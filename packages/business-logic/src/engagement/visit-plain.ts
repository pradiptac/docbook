import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";

/**
 * Plan D2: after a visit, "what the doctor found and what to do next" in
 * everyday words, plus a list of questions the patient wants to ask next time.
 * The summary is built only from what the doctor wrote; nothing is guessed.
 */

function fail(code: string, message: string, status = 400): never {
  throw new AuthorizationError(code, message, status);
}

/** Common short forms in Indian OPD notes and what they mean. */
const TERMS: Array<[RegExp, string]> = [
  [/\bk\/c\/o\b/gi, "known to have"],
  [/\bc\/o\b/gi, "complains of"],
  [/\bh\/o\b/gi, "history of"],
  [/\bs\/p\b/gi, "after"],
  [/\bT2DM\b|\bDM\s*(?:II|2)\b/g, "type 2 diabetes"],
  [/\bDM\b/g, "diabetes"],
  [/\bHTN\b/g, "high blood pressure"],
  [/\bURTI\b/g, "cold or throat infection"],
  [/\bLRTI\b/g, "chest infection"],
  [/\bUTI\b/g, "urine infection"],
  [/\bAGE\b/g, "stomach infection"],
  [/\bGERD\b|\bGORD\b/g, "acid reflux"],
  [/\bAPD\b/g, "acidity"],
  [/\bOA\b/g, "joint wear (osteoarthritis)"],
  [/\bRA\b/g, "rheumatoid arthritis"],
  [/\bIHD\b|\bCAD\b/g, "heart disease"],
  [/\bCOPD\b/g, "long-term lung disease (COPD)"],
  [/\bCKD\b/g, "long-term kidney disease"],
  [/\bLBP\b/g, "lower back pain"],
  [/\bAKI\b/g, "sudden kidney problem"],
  [/\bIDA\b/g, "low iron (anaemia)"],
  [/\bVit\.?\s*D\b/gi, "vitamin D"],
  [/\bB12\b/g, "vitamin B12"],
  [/\bBP\b/g, "blood pressure"],
  [/\bRBS\b/g, "random blood sugar"],
  [/\bFBS\b/g, "fasting blood sugar"],
  [/\bPPBS\b/g, "blood sugar after food"],
  [/\bHbA1c\b/gi, "3-month sugar average (HbA1c)"],
  [/\bCBC\b/g, "complete blood count"],
  [/\bLFT\b/g, "liver test"],
  [/\bKFT\b|\bRFT\b/g, "kidney test"],
  [/\bTFT\b/g, "thyroid test"],
  [/\bECG\b/g, "heart tracing (ECG)"],
  [/\bUSG\b/g, "ultrasound"],
  [/\bCXR\b/g, "chest X-ray"],
  [/\bf\/u\b|\bF\/U\b/g, "follow-up"],
  [/\bimp\b\.?/gi, "likely"],
  [/\bR\/O\b|\br\/o\b/g, "rule out"],
  [/\bSOS\b/g, "only when needed"],
  [/\bwk(s)?\b/gi, "week$1"],
  [/\bx\s*(\d+)\s*d(ays)?\b/gi, "for $1 days"],
];

export function plainWords(text: string): string {
  let out = text;
  for (const [re, plain] of TERMS) out = out.replace(re, plain);
  return out.replace(/\s{2,}/g, " ").trim();
}

const FREQ: Array<[RegExp, string]> = [
  [/^(OD|QD|once( a)? daily|1-0-0|0-0-1|0-1-0)$/i, "once a day"],
  [/^(BD|BID|twice( a)? daily|1-0-1|1-1-0|0-1-1)$/i, "twice a day"],
  [/^(TDS|TID|thrice( a)? daily|1-1-1)$/i, "three times a day"],
  [/^(QID|QDS|1-1-1-1)$/i, "four times a day"],
  [/^(HS|at bedtime)$/i, "at bedtime"],
  [/^(SOS|PRN|as needed)$/i, "only when needed"],
  [/^(STAT)$/i, "once, straight away"],
  [/^(weekly|once a week)$/i, "once a week"],
];

const TIMING: Array<[RegExp, string]> = [
  [/^(AC|before food|before meals?)$/i, "before food"],
  [/^(PC|after food|after meals?)$/i, "after food"],
  [/^(empty stomach)$/i, "on an empty stomach"],
  [/^(with food)$/i, "with food"],
];

function lookup(
  table: Array<[RegExp, string]>,
  raw: string | null | undefined,
): string | null {
  const v = raw?.trim();
  if (!v) return null;
  for (const [re, plain] of table) if (re.test(v)) return plain;
  return plainWords(v);
}

export type PlainRxItem = {
  medicineName: string;
  dosage?: string | null;
  frequency?: string | null;
  timing?: string | null;
  duration?: string | null;
  instructions?: string | null;
};

/** "Paracetamol 650 mg: twice a day, after food, for 5 days." */
/** "Only if…" reads oddly mid-sentence; keep acronyms like "BP" as they are. */
function lowerFirst(s: string): string {
  return /^[A-Z][a-z]/.test(s) ? s[0]!.toLowerCase() + s.slice(1) : s;
}

export function plainMedicineLine(i: PlainRxItem): string {
  const name = [
    i.medicineName.trim(),
    i.dosage?.trim() && !i.medicineName.includes(i.dosage.trim())
      ? i.dosage.trim()
      : "",
  ]
    .filter(Boolean)
    .join(" ");
  const duration = i.duration?.trim() ? plainWords(i.duration.trim()) : null;
  const how = [
    lookup(FREQ, i.frequency),
    lookup(TIMING, i.timing),
    duration ? (/^for\b/i.test(duration) ? duration : `for ${duration}`) : null,
    i.instructions?.trim()
      ? lowerFirst(plainWords(i.instructions.trim()))
      : null,
  ].filter(Boolean);
  return how.length ? `${name}: ${how.join(", ")}` : name;
}

export type PlainSummary = {
  /** Why the patient came, in their doctor's words made plain. */
  why: string | null;
  /** What the doctor found. */
  found: string | null;
  /** Things to do, in order: medicines, advice, tests, follow-up. */
  todo: string[];
  /** When to get help sooner. Always present for a completed visit with notes. */
  watchFor: string | null;
  /** Nothing written yet. */
  empty: boolean;
};

function splitLines(text: string | null | undefined): string[] {
  if (!text) return [];
  return text
    .split(/\r?\n|;|•|(?<=\.)\s+(?=[A-Z])/)
    .map((s) => s.replace(/^[-*\d.)\s]+/, "").trim())
    .filter((s) => s.length > 1);
}

function ddmmyyyy(iso: string): string {
  const [y, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}/${y}`;
}

export function plainVisitSummary(v: {
  note: {
    chiefComplaint?: string | null;
    assessment?: string | null;
    plan?: string | null;
  } | null;
  items: PlainRxItem[];
  prescriptionNotes?: string | null;
  followUp: { dueDate: string; note?: string | null } | null;
}): PlainSummary {
  const why = v.note?.chiefComplaint?.trim()
    ? plainWords(v.note.chiefComplaint)
    : null;
  const found = v.note?.assessment?.trim()
    ? plainWords(v.note.assessment)
    : null;
  const todo: string[] = [];
  if (v.items.length) {
    todo.push(
      v.items.length === 1
        ? "Take 1 medicine:"
        : `Take ${v.items.length} medicines:`,
      ...v.items.slice(0, 8).map((i) => `• ${plainMedicineLine(i)}`),
    );
  }
  for (const line of [
    ...splitLines(v.note?.plan),
    ...splitLines(v.prescriptionNotes),
  ].slice(0, 6)) {
    todo.push(plainWords(line));
  }
  if (v.followUp) {
    todo.push(
      `See the doctor again by ${ddmmyyyy(v.followUp.dueDate)}${v.followUp.note ? ` (${plainWords(v.followUp.note)})` : ""}.`,
    );
  }
  const empty = !why && !found && todo.length === 0;
  return {
    why,
    found,
    todo,
    watchFor: empty
      ? null
      : "Feeling worse, or new problems like high fever, trouble breathing or chest pain? Message the doctor or book a visit. In an emergency, call 112.",
    empty,
  };
}

/* ---------------- Questions for the next visit ---------------- */

const MAX_OPEN = 10;

export type VisitQuestionDto = {
  id: string;
  text: string;
  done: boolean;
  createdAt: string;
};

async function ownedVisit(
  db: PrismaClient,
  userId: string,
  appointmentId: string,
) {
  const a = await db.appointment.findFirst({
    where: { id: appointmentId, patientUserId: userId },
    select: { id: true, doctorProfileId: true, familyMemberId: true },
  });
  if (!a) fail("NOT_FOUND", "Visit not found.", 404);
  return a;
}

/** Open questions for this doctor (and the same family member), plus the last few ticked off. */
export async function listVisitQuestions(
  db: PrismaClient,
  userId: string,
  appointmentId: string,
): Promise<VisitQuestionDto[]> {
  const a = await ownedVisit(db, userId, appointmentId);
  const where = {
    userId,
    doctorProfileId: a.doctorProfileId,
    familyMemberId: a.familyMemberId,
  };
  const [open, done] = await Promise.all([
    db.visitQuestion.findMany({
      where: { ...where, doneAt: null },
      orderBy: { createdAt: "asc" },
      take: MAX_OPEN,
    }),
    db.visitQuestion.findMany({
      where: { ...where, doneAt: { not: null } },
      orderBy: { doneAt: "desc" },
      take: 5,
    }),
  ]);
  return [...open, ...done].map((r) => ({
    id: r.id,
    text: r.text,
    done: Boolean(r.doneAt),
    createdAt: r.createdAt.toISOString(),
  }));
}

export async function addVisitQuestion(
  db: PrismaClient,
  userId: string,
  appointmentId: string,
  text: unknown,
): Promise<VisitQuestionDto> {
  const t = typeof text === "string" ? text.replace(/\s+/g, " ").trim() : "";
  if (t.length < 3) fail("VALIDATION_ERROR", "Write your question.");
  if (t.length > 200) fail("VALIDATION_ERROR", "Keep it under 200 characters.");
  const a = await ownedVisit(db, userId, appointmentId);
  const open = await db.visitQuestion.count({
    where: {
      userId,
      doctorProfileId: a.doctorProfileId,
      familyMemberId: a.familyMemberId,
      doneAt: null,
    },
  });
  if (open >= MAX_OPEN)
    fail(
      "LIMIT",
      `You have ${MAX_OPEN} open questions. Tick some off first.`,
      409,
    );
  const row = await db.visitQuestion.create({
    data: {
      userId,
      doctorProfileId: a.doctorProfileId,
      familyMemberId: a.familyMemberId,
      fromAppointmentId: a.id,
      text: t,
    },
  });
  return {
    id: row.id,
    text: row.text,
    done: false,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function setVisitQuestionDone(
  db: PrismaClient,
  userId: string,
  id: string,
  done: boolean,
): Promise<{ ok: true }> {
  const res = await db.visitQuestion.updateMany({
    where: { id, userId },
    data: { doneAt: done ? new Date() : null },
  });
  if (res.count !== 1) fail("NOT_FOUND", "Question not found.", 404);
  return { ok: true };
}

export async function deleteVisitQuestion(
  db: PrismaClient,
  userId: string,
  id: string,
): Promise<{ ok: true }> {
  const res = await db.visitQuestion.deleteMany({ where: { id, userId } });
  if (res.count !== 1) fail("NOT_FOUND", "Question not found.", 404);
  return { ok: true };
}

/** For the doctor's pre-visit brief: what this patient wants to ask. */
export async function questionsForVisit(
  db: PrismaClient,
  a: {
    patientUserId: string;
    doctorProfileId: string;
    familyMemberId: string | null;
  },
): Promise<string[]> {
  const rows = await db.visitQuestion.findMany({
    where: {
      userId: a.patientUserId,
      doctorProfileId: a.doctorProfileId,
      familyMemberId: a.familyMemberId,
      doneAt: null,
    },
    orderBy: { createdAt: "asc" },
    take: MAX_OPEN,
    select: { text: true },
  });
  return rows.map((r) => r.text);
}
