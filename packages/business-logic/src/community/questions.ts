import type { Prisma, PrismaClient } from "@docbook/database";
import {
  answerQuestionSchema,
  askQuestionSchema,
  detectEmergencyText,
  moderateQuestionSchema,
  type QuestionModerationAction,
} from "@docbook/validation";
import { notifyUser } from "../engagement/inbox";
import { doctorName, fail, getCommunityConfig, parseInput, slugSuffix, slugifyTitle } from "./config";

const DAY_MS = 86_400_000;
export const PUBLIC_QUESTIONS_PAGE_SIZE = 20;
/** Doctors told about one newly approved question, at most. */
const NOTIFY_DOCTORS_MAX = 300;

export type QuestionStatus = "PENDING" | "APPROVED" | "ANSWERED" | "REJECTED";
export type QuestionEvent = QuestionModerationAction | "answer" | "answers_hidden";

/**
 * Moderation state machine. Returns the next status, or null when the event
 * is not allowed from `current`.
 *
 *   PENDING --approve--> APPROVED --answer--> ANSWERED
 *   PENDING | APPROVED | ANSWERED --reject--> REJECTED --restore--> APPROVED (ANSWERED if it has answers)
 *   ANSWERED --answers_hidden--> APPROVED
 */
export function nextQuestionStatus(
  current: QuestionStatus,
  event: QuestionEvent,
  hasVisibleAnswers = false,
): QuestionStatus | null {
  switch (event) {
    case "approve":
      return current === "PENDING" ? (hasVisibleAnswers ? "ANSWERED" : "APPROVED") : null;
    case "reject":
      return current === "REJECTED" ? null : "REJECTED";
    case "restore":
      return current === "REJECTED" ? (hasVisibleAnswers ? "ANSWERED" : "APPROVED") : null;
    case "answer":
      return current === "APPROVED" || current === "ANSWERED" ? "ANSWERED" : null;
    case "answers_hidden":
      return current === "ANSWERED" ? "APPROVED" : current === "APPROVED" ? "APPROVED" : null;
    default:
      return null;
  }
}

/** Questions doctors may answer. */
export const ANSWERABLE_STATUSES: QuestionStatus[] = ["APPROVED", "ANSWERED"];

export type AnsweringDoctor = {
  verificationStatus: string;
  isDemo: boolean;
  specialityIds: string[];
};

/** Why a doctor can't answer, or null when they can: verified, real, same speciality, open question. */
export function answerBlockReason(
  doctor: AnsweringDoctor | null,
  question: { status: string; specialityId: string },
): "not_doctor" | "not_verified" | "wrong_speciality" | "not_open" | null {
  if (!doctor) return "not_doctor";
  if (doctor.verificationStatus !== "APPROVED" || doctor.isDemo) return "not_verified";
  if (!ANSWERABLE_STATUSES.includes(question.status as QuestionStatus)) return "not_open";
  if (!doctor.specialityIds.includes(question.specialityId)) return "wrong_speciality";
  return null;
}

/** First word of an account name, never an email or phone; null when nothing usable. */
export function firstNameOf(name: string | null | undefined): string | null {
  const first = (name ?? "").trim().split(/\s+/)[0] ?? "";
  if (!first || first.includes("@") || /\d/.test(first)) return null;
  const clean = first.replace(/[^\p{L}\p{M}'-]/gu, "");
  if (clean.length < 2) return null;
  return clean.charAt(0).toUpperCase() + clean.slice(1, 30);
}

/* ---------------- Patient: ask ---------------- */

export async function askHealthQuestion(db: PrismaClient, userId: string, raw: unknown, now = new Date()) {
  const config = await getCommunityConfig(db);
  if (!config.questionsEnabled) fail("QUESTIONS_OFF", "Questions are paused right now. Please try again later.", 403);
  const input = parseInput(askQuestionSchema, raw);

  const speciality = await db.speciality.findUnique({ where: { id: input.specialityId }, select: { id: true, isActive: true } });
  if (!speciality?.isActive) fail("VALIDATION_ERROR", "Choose a speciality from the list.", 400);
  if (input.concernId) {
    const concern = await db.healthConcern.findUnique({ where: { id: input.concernId }, select: { specialityId: true, isActive: true } });
    if (!concern?.isActive || concern.specialityId !== speciality.id) {
      fail("VALIDATION_ERROR", "That problem doesn't match the speciality.", 400);
    }
  }

  const recent = await db.healthQuestion.count({
    where: { askerUserId: userId, createdAt: { gte: new Date(now.getTime() - DAY_MS) } },
  });
  if (recent >= config.questionsDailyLimit) {
    fail("RATE_LIMITED", `You can ask ${config.questionsDailyLimit} questions a day. Please try again tomorrow.`, 429);
  }

  const user = await db.user.findUnique({ where: { id: userId }, select: { name: true } });
  const check = detectEmergencyText(input.title, input.details);
  const base = slugifyTitle(input.title, "health-question");
  let created: { id: string; slug: string; status: string } | null = null;
  for (let attempt = 0; attempt < 3 && !created; attempt++) {
    try {
      created = await db.healthQuestion.create({
        data: {
          slug: `${base}-${slugSuffix()}`,
          askerUserId: userId,
          askerFirstName: input.anonymous ? null : firstNameOf(user?.name),
          anonymous: input.anonymous,
          forSelf: input.forSelf,
          ageYears: input.ageYears ?? null,
          gender: input.gender,
          title: input.title,
          details: input.details,
          specialityId: speciality.id,
          concernId: input.concernId,
          emergencyFlag: check.emergency,
        },
        select: { id: true, slug: true, status: true },
      });
    } catch (error) {
      if ((error as { code?: string }).code !== "P2002") throw error;
    }
  }
  if (!created) fail("CONFLICT", "Please try again.", 409);
  return { question: created, emergency: check };
}

export async function listMyQuestions(db: PrismaClient, userId: string, opts: { take?: number } = {}) {
  const rows = await db.healthQuestion.findMany({
    where: { askerUserId: userId },
    orderBy: { createdAt: "desc" },
    take: opts.take ?? 50,
    select: {
      id: true,
      slug: true,
      title: true,
      status: true,
      anonymous: true,
      rejectionReason: true,
      createdAt: true,
      speciality: { select: { name: true } },
      _count: { select: { answers: { where: { status: "PUBLISHED" } } } },
    },
  });
  return rows.map((r) => ({
    id: r.id,
    slug: r.slug,
    title: r.title,
    status: r.status,
    anonymous: r.anonymous,
    rejectionReason: r.rejectionReason,
    speciality: r.speciality.name,
    answers: r._count.answers,
    createdAt: r.createdAt.toISOString(),
  }));
}

/* ---------------- Doctor: open questions and answers ---------------- */

async function loadAnsweringDoctor(db: PrismaClient, userId: string) {
  const d = await db.doctorProfile.findUnique({
    where: { userId },
    select: {
      id: true,
      slug: true,
      verificationStatus: true,
      isDemo: true,
      displayName: true,
      user: { select: { name: true } },
      specialities: { select: { specialityId: true, speciality: { select: { name: true } } } },
    },
  });
  if (!d) return null;
  return {
    ...d,
    specialityIds: d.specialities.map((s) => s.specialityId),
    specialityNames: d.specialities.map((s) => s.speciality.name),
  };
}

const DOCTOR_QUESTION_SELECT = {
  id: true,
  slug: true,
  title: true,
  details: true,
  ageYears: true,
  gender: true,
  forSelf: true,
  askerFirstName: true,
  status: true,
  emergencyFlag: true,
  createdAt: true,
  speciality: { select: { name: true } },
  concern: { select: { name: true } },
} satisfies Prisma.HealthQuestionSelect;

/**
 * The doctor's "Open questions": approved questions in their specialities.
 * `open` hides ones they already answered; `answered` lists their answers.
 */
export async function listDoctorQuestions(
  db: PrismaClient,
  userId: string,
  options: { tab?: "open" | "answered"; limit?: number } = {},
) {
  const doctor = await loadAnsweringDoctor(db, userId);
  if (!doctor) fail("DOCTOR_PROFILE_REQUIRED", "Create your doctor profile first.", 403);
  const verified = doctor.verificationStatus === "APPROVED" && !doctor.isDemo;
  const tab = options.tab ?? "open";
  const limit = Math.min(500, Math.max(1, options.limit ?? 50));
  const base = {
    specialities: doctor.specialityNames,
    verified,
    profileSlug: doctor.slug,
  };
  if (!verified || !doctor.specialityIds.length) return { ...base, tab, items: [], counts: { open: 0, answered: 0 } };

  const openWhere: Prisma.HealthQuestionWhereInput = {
    status: { in: ANSWERABLE_STATUSES },
    specialityId: { in: doctor.specialityIds },
    answers: { none: { doctorProfileId: doctor.id } },
  };
  const answeredWhere: Prisma.HealthQuestionWhereInput = {
    answers: { some: { doctorProfileId: doctor.id } },
  };
  const [rows, open, answered] = await Promise.all([
    db.healthQuestion.findMany({
      where: tab === "open" ? openWhere : answeredWhere,
      orderBy: { createdAt: tab === "open" ? "asc" : "desc" },
      take: limit,
      select: {
        ...DOCTOR_QUESTION_SELECT,
        _count: { select: { answers: { where: { status: "PUBLISHED" } } } },
        answers: { where: { doctorProfileId: doctor.id }, select: { id: true, body: true, status: true, updatedAt: true } },
      },
    }),
    db.healthQuestion.count({ where: openWhere }),
    db.healthQuestion.count({ where: answeredWhere }),
  ]);
  return {
    ...base,
    tab,
    counts: { open, answered },
    items: rows.map((r) => ({
      id: r.id,
      slug: r.slug,
      title: r.title,
      details: r.details,
      ageYears: r.ageYears,
      gender: r.gender,
      forSelf: r.forSelf,
      askerFirstName: r.askerFirstName,
      status: r.status,
      emergencyFlag: r.emergencyFlag,
      speciality: r.speciality.name,
      concern: r.concern?.name ?? null,
      answers: r._count.answers,
      createdAt: r.createdAt.toISOString(),
      myAnswer: r.answers[0]
        ? { id: r.answers[0].id, body: r.answers[0].body, status: r.answers[0].status, updatedAt: r.answers[0].updatedAt.toISOString() }
        : null,
    })),
  };
}

/** A verified doctor in the question's speciality answers (or edits their answer). */
export async function answerHealthQuestion(
  db: PrismaClient,
  userId: string,
  questionId: string,
  raw: unknown,
  now = new Date(),
) {
  const input = parseInput(answerQuestionSchema, raw);
  const doctor = await loadAnsweringDoctor(db, userId);
  const question = await db.healthQuestion.findUnique({
    where: { id: questionId },
    select: { id: true, slug: true, title: true, status: true, specialityId: true, askerUserId: true, answeredAt: true },
  });
  if (!question) fail("NOT_FOUND", "Question not found.", 404);
  const reason = answerBlockReason(doctor, question);
  if (reason === "not_doctor") fail("DOCTOR_PROFILE_REQUIRED", "Only doctors can answer.", 403);
  if (reason === "not_verified") fail("DOCTOR_NOT_VERIFIED", "Your profile must be verified before you can answer.", 403);
  if (reason === "wrong_speciality") fail("WRONG_SPECIALITY", "This question is outside your speciality.", 403);
  if (reason === "not_open") fail("QUESTION_CLOSED", "This question is not open for answers.", 409);
  const d = doctor!;

  const existing = await db.healthAnswer.findUnique({
    where: { questionId_doctorProfileId: { questionId, doctorProfileId: d.id } },
    select: { id: true, status: true },
  });
  if (existing?.status === "HIDDEN") fail("ANSWER_HIDDEN", "A moderator hid your answer, so it can't be edited.", 409);
  const answer = existing
    ? await db.healthAnswer.update({ where: { id: existing.id }, data: { body: input.body } })
    : await db.healthAnswer.create({ data: { questionId, doctorProfileId: d.id, body: input.body } });

  const next = nextQuestionStatus(question.status as QuestionStatus, "answer");
  if (next && (next !== question.status || !question.answeredAt)) {
    await db.healthQuestion.update({
      where: { id: questionId },
      data: { status: next, answeredAt: question.answeredAt ?? now },
    });
  }
  if (!existing) {
    await notifyUser(
      db,
      {
        userId: question.askerUserId,
        kind: "question",
        title: `${doctorName(d)} answered your question`,
        body: question.title,
        href: `/questions/${question.slug}`,
      },
      { now },
    );
  }
  return { id: answer.id, questionSlug: question.slug, created: !existing };
}

/* ---------------- Admin moderation ---------------- */

export async function listQuestionsForModeration(
  db: PrismaClient,
  options: { status?: QuestionStatus; q?: string; limit?: number } = {},
) {
  const limit = Math.min(200, Math.max(1, options.limit ?? 50));
  const q = options.q?.trim();
  const where: Prisma.HealthQuestionWhereInput = {
    ...(options.status ? { status: options.status } : {}),
    ...(q ? { OR: [{ title: { contains: q, mode: "insensitive" } }, { details: { contains: q, mode: "insensitive" } }] } : {}),
  };
  const [rows, grouped] = await Promise.all([
    db.healthQuestion.findMany({
      where,
      orderBy: { createdAt: options.status === "PENDING" ? "asc" : "desc" },
      take: limit,
      select: {
        id: true,
        slug: true,
        title: true,
        details: true,
        ageYears: true,
        gender: true,
        forSelf: true,
        anonymous: true,
        askerFirstName: true,
        status: true,
        emergencyFlag: true,
        rejectionReason: true,
        specialityId: true,
        concernId: true,
        createdAt: true,
        moderatedAt: true,
        speciality: { select: { name: true } },
        concern: { select: { name: true } },
        asker: { select: { email: true } },
        answers: {
          orderBy: { createdAt: "asc" },
          select: {
            id: true,
            body: true,
            status: true,
            createdAt: true,
            doctor: { select: { slug: true, displayName: true, user: { select: { name: true } } } },
          },
        },
      },
    }),
    db.healthQuestion.groupBy({ by: ["status"], _count: { _all: true } }),
  ]);
  const counts: Record<string, number> = {};
  for (const g of grouped) counts[g.status] = g._count._all;
  return {
    counts,
    items: rows.map((r) => ({
      id: r.id,
      slug: r.slug,
      title: r.title,
      details: r.details,
      ageYears: r.ageYears,
      gender: r.gender,
      forSelf: r.forSelf,
      anonymous: r.anonymous,
      askerFirstName: r.askerFirstName,
      askerEmail: r.asker.email,
      status: r.status,
      emergencyFlag: r.emergencyFlag,
      rejectionReason: r.rejectionReason,
      specialityId: r.specialityId,
      concernId: r.concernId,
      speciality: r.speciality.name,
      concern: r.concern?.name ?? null,
      createdAt: r.createdAt.toISOString(),
      moderatedAt: r.moderatedAt?.toISOString() ?? null,
      answers: r.answers.map((a) => ({
        id: a.id,
        body: a.body,
        status: a.status,
        createdAt: a.createdAt.toISOString(),
        doctorName: doctorName(a.doctor),
        doctorSlug: a.doctor.slug,
      })),
    })),
  };
}

/** Tell verified doctors in the speciality that a question is waiting (inbox + push). */
export async function notifyDoctorsOfQuestion(
  db: PrismaClient,
  question: { id: string; title: string; specialityId: string },
  now = new Date(),
) {
  const [speciality, doctors] = await Promise.all([
    db.speciality.findUnique({ where: { id: question.specialityId }, select: { name: true } }),
    db.doctorProfile.findMany({
      where: {
        verificationStatus: "APPROVED",
        isDemo: false,
        specialities: { some: { specialityId: question.specialityId } },
      },
      select: { userId: true },
      take: NOTIFY_DOCTORS_MAX,
    }),
  ]);
  for (const d of doctors) {
    await notifyUser(
      db,
      {
        userId: d.userId,
        kind: "question",
        title: `New question in ${speciality?.name ?? "your speciality"}`,
        body: question.title,
        href: `/doctor/questions#q-${question.id}`,
      },
      { now },
    );
  }
  return doctors.length;
}

/** Approve, reject or restore a question, and/or fix its text or speciality. */
export async function moderateHealthQuestion(
  db: PrismaClient,
  adminId: string,
  id: string,
  raw: unknown,
  now = new Date(),
) {
  const input = parseInput(moderateQuestionSchema, raw);
  const q = await db.healthQuestion.findUnique({
    where: { id },
    select: {
      id: true,
      slug: true,
      title: true,
      status: true,
      specialityId: true,
      askerUserId: true,
      _count: { select: { answers: { where: { status: "PUBLISHED" } } } },
    },
  });
  if (!q) fail("NOT_FOUND", "Question not found.", 404);

  const data: Prisma.HealthQuestionUncheckedUpdateInput = {};
  if (input.title) data.title = input.title;
  if (input.details) data.details = input.details;
  if (input.specialityId && input.specialityId !== q.specialityId) {
    const s = await db.speciality.findUnique({ where: { id: input.specialityId }, select: { isActive: true } });
    if (!s?.isActive) fail("VALIDATION_ERROR", "Choose an active speciality.", 400);
    data.specialityId = input.specialityId;
    if (input.concernId === undefined) data.concernId = null;
  }
  if (input.concernId !== undefined) data.concernId = input.concernId;

  let next: QuestionStatus | null = null;
  if (input.action) {
    next = nextQuestionStatus(q.status as QuestionStatus, input.action, q._count.answers > 0);
    if (!next) fail("INVALID_TRANSITION", `Can't ${input.action} a question that is ${q.status.toLowerCase()}.`, 409);
    data.status = next;
    data.moderatedById = adminId;
    data.moderatedAt = now;
    data.rejectionReason = input.action === "reject" ? input.reason?.trim() || null : null;
  }
  const updated = await db.healthQuestion.update({
    where: { id },
    data,
    select: { id: true, slug: true, title: true, status: true, specialityId: true },
  });
  await db.auditLog
    .create({
      data: {
        actorId: adminId,
        action: input.action ? `community.question_${input.action}` : "community.question_edited",
        entityType: "health_question",
        entityId: id,
        metadata: { from: q.status, to: updated.status },
      },
    })
    .catch(() => undefined);

  let doctorsNotified = 0;
  if (input.action === "approve" || (input.action === "restore" && q.status === "REJECTED")) {
    doctorsNotified = await notifyDoctorsOfQuestion(db, updated, now);
    await notifyUser(
      db,
      {
        userId: q.askerUserId,
        kind: "question",
        title: "Your question is now with doctors",
        body: updated.title,
        href: "/patient/questions",
      },
      { now, push: false },
    );
  } else if (input.action === "reject") {
    await notifyUser(
      db,
      {
        userId: q.askerUserId,
        kind: "question",
        title: "We couldn't publish your question",
        body: input.reason?.trim() || "It didn't meet our guidelines. You can ask again with more detail.",
        href: "/patient/questions",
      },
      { now, push: false },
    );
  }
  return { ...updated, doctorsNotified };
}

/** Hide or show one answer; the question's status follows its visible answers. */
export async function moderateHealthAnswer(db: PrismaClient, adminId: string, answerId: string, status: "PUBLISHED" | "HIDDEN") {
  const a = await db.healthAnswer.findUnique({ where: { id: answerId }, select: { id: true, questionId: true } });
  if (!a) fail("NOT_FOUND", "Answer not found.", 404);
  await db.healthAnswer.update({ where: { id: answerId }, data: { status } });
  const q = await db.healthQuestion.findUnique({
    where: { id: a.questionId },
    select: { status: true, answeredAt: true, _count: { select: { answers: { where: { status: "PUBLISHED" } } } } },
  });
  if (q) {
    const visible = q._count.answers > 0;
    const next =
      visible && q.status === "APPROVED"
        ? nextQuestionStatus("APPROVED", "answer")
        : !visible && q.status === "ANSWERED"
          ? nextQuestionStatus("ANSWERED", "answers_hidden")
          : null;
    if (next) {
      await db.healthQuestion.update({
        where: { id: a.questionId },
        data: { status: next, ...(next === "ANSWERED" && !q.answeredAt ? { answeredAt: new Date() } : {}) },
      });
    }
  }
  await db.auditLog
    .create({
      data: { actorId: adminId, action: `community.answer_${status.toLowerCase()}`, entityType: "health_answer", entityId: answerId },
    })
    .catch(() => undefined);
  return { id: answerId, status };
}

/* ---------------- Public pages ---------------- */

/**
 * Everything a public page may show about a question. It never selects the
 * asker's account (no user id, name, email or phone): only the first-name
 * snapshot, which is null for anonymous questions.
 */
export const PUBLIC_QUESTION_SELECT = {
  id: true,
  slug: true,
  title: true,
  details: true,
  ageYears: true,
  gender: true,
  forSelf: true,
  askerFirstName: true,
  createdAt: true,
  answeredAt: true,
  updatedAt: true,
  speciality: { select: { name: true, slug: true } },
  concern: { select: { name: true, slug: true } },
} satisfies Prisma.HealthQuestionSelect;

/** Public questions: answered, with at least one visible answer. */
export const PUBLIC_QUESTION_WHERE = {
  status: "ANSWERED",
  answers: { some: { status: "PUBLISHED" } },
} satisfies Prisma.HealthQuestionWhereInput;

const PUBLIC_ANSWER_SELECT = {
  id: true,
  body: true,
  createdAt: true,
  updatedAt: true,
  doctor: {
    select: {
      slug: true,
      displayName: true,
      photoObjectKey: true,
      yearsExperience: true,
      user: { select: { name: true } },
      specialities: { select: { speciality: { select: { name: true } } }, take: 2 },
    },
  },
} satisfies Prisma.HealthAnswerSelect;

export type PublicQuestionListItem = {
  slug: string;
  title: string;
  excerpt: string;
  speciality: { name: string; slug: string };
  answers: number;
  answeredAt: string | null;
  firstDoctor: string | null;
};

export async function listPublicQuestions(
  db: PrismaClient,
  options: { speciality?: string; q?: string; page?: number } = {},
) {
  const page = Math.max(1, options.page ?? 1);
  const q = options.q?.trim();
  const where: Prisma.HealthQuestionWhereInput = {
    ...PUBLIC_QUESTION_WHERE,
    ...(options.speciality ? { speciality: { slug: options.speciality } } : {}),
    ...(q ? { OR: [{ title: { contains: q, mode: "insensitive" } }, { details: { contains: q, mode: "insensitive" } }] } : {}),
  };
  const [rows, total, bySpeciality] = await Promise.all([
    db.healthQuestion.findMany({
      where,
      orderBy: { answeredAt: "desc" },
      skip: (page - 1) * PUBLIC_QUESTIONS_PAGE_SIZE,
      take: PUBLIC_QUESTIONS_PAGE_SIZE,
      select: {
        ...PUBLIC_QUESTION_SELECT,
        _count: { select: { answers: { where: { status: "PUBLISHED" } } } },
        answers: {
          where: { status: "PUBLISHED" },
          orderBy: { createdAt: "asc" },
          take: 1,
          select: { doctor: { select: { displayName: true, user: { select: { name: true } } } } },
        },
      },
    }),
    db.healthQuestion.count({ where }),
    db.healthQuestion.groupBy({ by: ["specialityId"], where: PUBLIC_QUESTION_WHERE, _count: { _all: true } }),
  ]);
  const specIds = bySpeciality.map((g) => g.specialityId);
  const specs = specIds.length
    ? await db.speciality.findMany({ where: { id: { in: specIds } }, select: { id: true, name: true, slug: true } })
    : [];
  const countOf = new Map(bySpeciality.map((g) => [g.specialityId, g._count._all]));
  const items: PublicQuestionListItem[] = rows.map((r) => ({
    slug: r.slug,
    title: r.title,
    excerpt: r.details.length > 220 ? `${r.details.slice(0, 217).trimEnd()}…` : r.details,
    speciality: r.speciality,
    answers: r._count.answers,
    answeredAt: r.answeredAt?.toISOString() ?? null,
    firstDoctor: r.answers[0] ? doctorName(r.answers[0].doctor) : null,
  }));
  return {
    items,
    total,
    page,
    pageSize: PUBLIC_QUESTIONS_PAGE_SIZE,
    specialities: specs
      .map((s) => ({ name: s.name, slug: s.slug, count: countOf.get(s.id) ?? 0 }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
  };
}

export async function getPublicQuestion(db: PrismaClient, slug: string) {
  const row = await db.healthQuestion.findFirst({
    where: { slug, ...PUBLIC_QUESTION_WHERE },
    select: {
      ...PUBLIC_QUESTION_SELECT,
      specialityId: true,
      answers: { where: { status: "PUBLISHED" }, orderBy: { createdAt: "asc" }, select: PUBLIC_ANSWER_SELECT },
    },
  });
  if (!row) return null;
  const related = await db.healthQuestion.findMany({
    where: { ...PUBLIC_QUESTION_WHERE, specialityId: row.specialityId, NOT: { id: row.id } },
    orderBy: { answeredAt: "desc" },
    take: 5,
    select: { slug: true, title: true },
  });
  return {
    slug: row.slug,
    title: row.title,
    details: row.details,
    ageYears: row.ageYears,
    gender: row.gender,
    forSelf: row.forSelf,
    askerFirstName: row.askerFirstName,
    createdAt: row.createdAt.toISOString(),
    answeredAt: row.answeredAt?.toISOString() ?? null,
    updatedAt: row.updatedAt.toISOString(),
    speciality: row.speciality,
    concern: row.concern,
    answers: row.answers.map((a) => ({
      id: a.id,
      body: a.body,
      createdAt: a.createdAt.toISOString(),
      updatedAt: a.updatedAt.toISOString(),
      doctor: {
        name: doctorName(a.doctor),
        slug: a.doctor.slug,
        photoUrl: a.doctor.photoObjectKey ? `/api/v1/doctors/${encodeURIComponent(a.doctor.slug)}/photo` : null,
        yearsExperience: a.doctor.yearsExperience,
        specialities: a.doctor.specialities.map((s) => s.speciality.name),
      },
    })),
    related,
  };
}

/** Slugs of public questions for the sitemap. */
export async function listPublicQuestionSlugs(db: PrismaClient, take = 5000) {
  return db.healthQuestion.findMany({
    where: PUBLIC_QUESTION_WHERE,
    orderBy: { answeredAt: "desc" },
    take,
    select: { slug: true, updatedAt: true },
  });
}

/** Active specialities and problems for the ask form's dropdowns. */
export async function listQuestionFormOptions(db: PrismaClient) {
  const [specialities, concerns] = await Promise.all([
    db.speciality.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: { id: true, name: true, slug: true },
    }),
    db.healthConcern.findMany({
      where: { isActive: true, speciality: { isActive: true } },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: { id: true, name: true, hindiName: true, slug: true, specialityId: true },
    }),
  ]);
  return { specialities, concerns };
}
