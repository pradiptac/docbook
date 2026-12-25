import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { notifyUser } from "./inbox";

/**
 * Plan E1: "Ask my doctor about this report". A patient sends one of their
 * health records to a doctor they have seen; the doctor gives a short verdict.
 */

export const REVIEW_VERDICTS = {
  normal: "All normal",
  discuss: "Let's talk about it",
  change_medicine: "Change in medicine",
  repeat_test: "Repeat the test",
} as const;
export type ReviewVerdict = keyof typeof REVIEW_VERDICTS;

/** Open requests a patient may have at once, so this stays a quick look and not free consults. */
export const OPEN_REVIEWS_PER_PATIENT = 3;
/** How far back a completed visit makes a doctor someone you can ask. */
const SEEN_WITHIN_DAYS = 365;
const DAY = 86_400_000;

function fail(code: string, message: string, status: number): never {
  throw new AuthorizationError(code, message, status);
}

function doctorName(d: { displayName: string | null; user: { name: string } }) {
  return d.displayName?.trim() || d.user.name;
}

export type ReportReviewDto = {
  id: string;
  recordId: string;
  recordTitle: string;
  recordKind: string;
  recordDate: string;
  recordUrl: string;
  doctorName: string;
  doctorSlug: string;
  question: string | null;
  status: "requested" | "answered" | "withdrawn";
  verdict: ReviewVerdict | null;
  verdictLabel: string | null;
  reply: string | null;
  askedAt: string;
  answeredAt: string | null;
  isNew: boolean;
};

/** Doctors the patient may ask: a completed visit in the last year, for any family member. */
async function doctorsSeen(db: PrismaClient, patientUserId: string, now: Date) {
  const visits = await db.appointment.findMany({
    where: {
      patientUserId,
      status: "COMPLETED",
      startsAt: { gte: new Date(now.getTime() - SEEN_WITHIN_DAYS * DAY) },
    },
    orderBy: { startsAt: "desc" },
    select: {
      startsAt: true,
      doctor: {
        select: {
          id: true,
          slug: true,
          displayName: true,
          messagesEnabled: true,
          user: { select: { name: true } },
          specialities: {
            take: 1,
            select: { speciality: { select: { name: true } } },
          },
        },
      },
    },
    take: 200,
  });
  const seen = new Map<
    string,
    {
      doctorProfileId: string;
      name: string;
      slug: string;
      speciality: string | null;
      lastVisitAt: string;
      accepts: boolean;
    }
  >();
  for (const v of visits) {
    if (seen.has(v.doctor.id)) continue;
    seen.set(v.doctor.id, {
      doctorProfileId: v.doctor.id,
      name: doctorName(v.doctor),
      slug: v.doctor.slug,
      speciality: v.doctor.specialities[0]?.speciality.name ?? null,
      lastVisitAt: v.startsAt.toISOString(),
      // Doctors who switched off patient messages don't take report questions either.
      accepts: v.doctor.messagesEnabled,
    });
  }
  return [...seen.values()];
}

function toDto(
  r: {
    id: string;
    question: string | null;
    status: string;
    verdict: string | null;
    reply: string | null;
    createdAt: Date;
    answeredAt: Date | null;
    seenAt: Date | null;
    record: { id: string; title: string; kind: string; recordDate: Date };
  },
  doctor: { name: string; slug: string },
): ReportReviewDto {
  const verdict =
    r.verdict && r.verdict in REVIEW_VERDICTS
      ? (r.verdict as ReviewVerdict)
      : null;
  return {
    id: r.id,
    recordId: r.record.id,
    recordTitle: r.record.title,
    recordKind: r.record.kind,
    recordDate: r.record.recordDate.toISOString().slice(0, 10),
    recordUrl: `/api/v1/me/health-records/${r.record.id}`,
    doctorName: doctor.name,
    doctorSlug: doctor.slug,
    question: r.question,
    status: r.status as ReportReviewDto["status"],
    verdict,
    verdictLabel: verdict ? REVIEW_VERDICTS[verdict] : null,
    reply: r.reply,
    askedAt: r.createdAt.toISOString(),
    answeredAt: r.answeredAt?.toISOString() ?? null,
    isNew: r.status === "answered" && !r.seenAt,
  };
}

const RECORD_SELECT = {
  select: { id: true, title: true, kind: true, recordDate: true },
} as const;

/** Patient: their requests (newest first) and the doctors they can ask. */
export async function myReportReviews(
  db: PrismaClient,
  patientUserId: string,
  now = new Date(),
) {
  const [rows, doctors] = await Promise.all([
    db.reportReview.findMany({
      where: { patientUserId, status: { not: "withdrawn" } },
      orderBy: { createdAt: "desc" },
      take: 50,
      include: { record: RECORD_SELECT },
    }),
    doctorsSeen(db, patientUserId, now),
  ]);
  const names = await doctorNames(db, [
    ...new Set(rows.map((r) => r.doctorProfileId)),
  ]);
  const reviews = rows.map((r) =>
    toDto(r, names.get(r.doctorProfileId) ?? { name: "Doctor", slug: "" }),
  );
  const open = reviews.filter((r) => r.status === "requested").length;
  return {
    reviews,
    doctors,
    openCount: open,
    openLimit: OPEN_REVIEWS_PER_PATIENT,
    verdicts: Object.entries(REVIEW_VERDICTS).map(([key, label]) => ({
      key,
      label,
    })),
  };
}

async function doctorNames(db: PrismaClient, ids: string[]) {
  if (!ids.length) return new Map<string, { name: string; slug: string }>();
  const docs = await db.doctorProfile.findMany({
    where: { id: { in: ids } },
    select: {
      id: true,
      slug: true,
      displayName: true,
      user: { select: { name: true } },
    },
  });
  return new Map(
    docs.map((d) => [d.id, { name: doctorName(d), slug: d.slug }]),
  );
}

/** Patient sends a record to a doctor they have seen. */
export async function requestReportReview(
  db: PrismaClient,
  patientUserId: string,
  input: {
    recordId: string;
    doctorProfileId: string;
    question?: string | null;
  },
  now = new Date(),
) {
  const record = await db.healthRecord.findFirst({
    where: { id: input.recordId, ownerUserId: patientUserId },
    select: { id: true, title: true },
  });
  if (!record) fail("NOT_FOUND", "Report not found.", 404);
  const doctor = (await doctorsSeen(db, patientUserId, now)).find(
    (d) => d.doctorProfileId === input.doctorProfileId,
  );
  if (!doctor)
    fail(
      "FORBIDDEN",
      "You can ask a doctor you have seen in the last year.",
      403,
    );
  if (!doctor.accepts)
    fail(
      "FORBIDDEN",
      "This doctor doesn't take questions between visits.",
      403,
    );
  const [dupe, open] = await Promise.all([
    db.reportReview.findFirst({
      where: {
        healthRecordId: record.id,
        doctorProfileId: doctor.doctorProfileId,
        status: "requested",
      },
      select: { id: true },
    }),
    db.reportReview.count({ where: { patientUserId, status: "requested" } }),
  ]);
  if (dupe)
    fail("CONFLICT", "You've already sent this report to this doctor.", 409);
  if (open >= OPEN_REVIEWS_PER_PATIENT)
    fail(
      "LIMIT",
      `You can have ${OPEN_REVIEWS_PER_PATIENT} reports waiting at a time. Please wait for an answer.`,
      429,
    );
  const question = input.question?.trim().slice(0, 300) || null;
  await db.reportReview.create({
    data: {
      healthRecordId: record.id,
      patientUserId,
      doctorProfileId: doctor.doctorProfileId,
      question,
    },
  });
  const [owner, doc] = await Promise.all([
    db.user.findUnique({
      where: { id: patientUserId },
      select: { name: true },
    }),
    db.doctorProfile.findUnique({
      where: { id: doctor.doctorProfileId },
      select: { userId: true },
    }),
  ]);
  if (doc)
    await notifyUser(
      db,
      {
        userId: doc.userId,
        kind: "lab",
        title: `${owner?.name ?? "A patient"} sent a report to look at`,
        body: question ?? record.title,
        href: "/doctor/report-reviews",
      },
      { now },
    );
  return myReportReviews(db, patientUserId, now);
}

/** Patient takes a request back before it's answered. */
export async function withdrawReportReview(
  db: PrismaClient,
  patientUserId: string,
  id: string,
  now = new Date(),
) {
  const res = await db.reportReview.updateMany({
    where: { id, patientUserId, status: "requested" },
    data: { status: "withdrawn" },
  });
  if (!res.count) fail("NOT_FOUND", "Request not found.", 404);
  return myReportReviews(db, patientUserId, now);
}

/** Patient has read the answers. */
export async function markReportReviewsSeen(
  db: PrismaClient,
  patientUserId: string,
  now = new Date(),
) {
  await db.reportReview.updateMany({
    where: { patientUserId, status: "answered", seenAt: null },
    data: { seenAt: now },
  });
  return { ok: true };
}

async function doctorProfileId(db: PrismaClient, doctorUserId: string) {
  const d = await db.doctorProfile.findUnique({
    where: { userId: doctorUserId },
    select: { id: true },
  });
  if (!d) fail("DOCTOR_NOT_FOUND", "Doctor profile not found.", 404);
  return d.id;
}

export type DoctorReportReview = {
  id: string;
  patient: string;
  recordTitle: string;
  recordKind: string;
  recordDate: string;
  recordUrl: string;
  contentType: string;
  question: string | null;
  askedAt: string;
  status: "requested" | "answered";
  verdict: ReviewVerdict | null;
  verdictLabel: string | null;
  reply: string | null;
  answeredAt: string | null;
};

/** Doctor: reports waiting for a look, then the last answered ones. */
export async function doctorReportReviews(
  db: PrismaClient,
  doctorUserId: string,
) {
  const id = await doctorProfileId(db, doctorUserId);
  const rows = await db.reportReview.findMany({
    where: { doctorProfileId: id, status: { in: ["requested", "answered"] } },
    orderBy: { createdAt: "desc" },
    take: 80,
    include: {
      record: {
        select: {
          id: true,
          title: true,
          kind: true,
          recordDate: true,
          contentType: true,
          familyMemberId: true,
          owner: { select: { name: true } },
        },
      },
    },
  });
  const famIds = [
    ...new Set(
      rows.map((r) => r.record.familyMemberId).filter((x): x is string => !!x),
    ),
  ];
  const fam = famIds.length
    ? new Map(
        (
          await db.patientFamilyMember.findMany({
            where: { id: { in: famIds } },
            select: { id: true, fullName: true },
          })
        ).map((f) => [f.id, f.fullName]),
      )
    : new Map<string, string>();
  const list: DoctorReportReview[] = rows.map((r) => {
    const verdict =
      r.verdict && r.verdict in REVIEW_VERDICTS
        ? (r.verdict as ReviewVerdict)
        : null;
    return {
      id: r.id,
      patient:
        (r.record.familyMemberId && fam.get(r.record.familyMemberId)) ||
        r.record.owner.name,
      recordTitle: r.record.title,
      recordKind: r.record.kind,
      recordDate: r.record.recordDate.toISOString().slice(0, 10),
      recordUrl: `/api/v1/me/health-records/${r.record.id}`,
      contentType: r.record.contentType,
      question: r.question,
      askedAt: r.createdAt.toISOString(),
      status: r.status as "requested" | "answered",
      verdict,
      verdictLabel: verdict ? REVIEW_VERDICTS[verdict] : null,
      reply: r.reply,
      answeredAt: r.answeredAt?.toISOString() ?? null,
    };
  });
  const waiting = list.filter((r) => r.status === "requested").reverse(); // oldest first
  const answered = list.filter((r) => r.status === "answered").slice(0, 30);
  return {
    waiting,
    answered,
    verdicts: Object.entries(REVIEW_VERDICTS).map(([key, label]) => ({
      key,
      label,
    })),
  };
}

/** Doctor answers with a verdict and an optional line. */
export async function answerReportReview(
  db: PrismaClient,
  doctorUserId: string,
  id: string,
  input: { verdict: string; reply?: string | null },
  now = new Date(),
) {
  const docId = await doctorProfileId(db, doctorUserId);
  if (!(input.verdict in REVIEW_VERDICTS))
    fail("VALIDATION_ERROR", "Choose what you think of the report.", 400);
  const reply = input.reply?.trim().slice(0, 600) || null;
  if (
    (input.verdict === "change_medicine" || input.verdict === "repeat_test") &&
    !reply
  )
    fail(
      "VALIDATION_ERROR",
      "Add a line so the patient knows what to do.",
      400,
    );
  const row = await db.reportReview.findFirst({
    where: { id, doctorProfileId: docId, status: "requested" },
    include: { record: { select: { title: true } } },
  });
  if (!row) fail("NOT_FOUND", "Request not found or already answered.", 404);
  await db.reportReview.update({
    where: { id: row.id },
    data: {
      status: "answered",
      verdict: input.verdict,
      reply,
      answeredAt: now,
    },
  });
  const names = await doctorNames(db, [docId]);
  const name = names.get(docId)?.name ?? "Your doctor";
  await notifyUser(
    db,
    {
      userId: row.patientUserId,
      kind: "lab",
      title: `${name} looked at your report`,
      body: `${row.record.title}: ${REVIEW_VERDICTS[input.verdict as ReviewVerdict]}${reply ? `. ${reply.slice(0, 100)}` : ""}`,
      href: "/patient/health#doctor-reviews",
    },
    { now },
  );
  return doctorReportReviews(db, doctorUserId);
}

/** True when the doctor has an open or answered request for this record (lets them open the file). */
export async function reviewSharesRecord(
  db: PrismaClient,
  doctorUserId: string,
  recordId: string,
) {
  const d = await db.doctorProfile.findUnique({
    where: { userId: doctorUserId },
    select: { id: true },
  });
  if (!d) return false;
  const hit = await db.reportReview.findFirst({
    where: {
      healthRecordId: recordId,
      doctorProfileId: d.id,
      status: { in: ["requested", "answered"] },
    },
    select: { id: true },
  });
  return Boolean(hit);
}

/** Count for the doctor's morning brief. */
export async function waitingReportReviews(
  db: PrismaClient,
  doctorProfileId: string,
) {
  return db.reportReview.count({
    where: { doctorProfileId, status: "requested" },
  });
}
