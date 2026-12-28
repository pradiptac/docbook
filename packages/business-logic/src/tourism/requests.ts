import { randomInt } from "node:crypto";
import type {
  Prisma,
  PrismaClient,
  TourismCase,
  TourismRequestStatus,
} from "@docbook/database";
import { LOCALES } from "@docbook/i18n";
import { AuthorizationError } from "../authz/permissions";
import { istDateString, istDayRange } from "../engagement/dates";
import { getLabsConfig } from "../labs/config";
import {
  canBeTourismCoordinator,
  denyTourismAction,
  lockOpenTourismCase,
  notFound,
  requireTourismAccess,
  requireTourismStaff,
  TOURISM_CLINIC_STAFF,
} from "./access";
import { assertTourismOn } from "./config";
import { recordTourismEvent } from "./events";
import { readTourismText, tourismInvalid } from "./input";
import { noticeTourismRequest, sendTourismNotice } from "./notices";
import {
  rank,
  searchTourismRecipients,
  type TourismRecipient,
} from "./recipients";
import {
  ACTIVE_PROVIDER_WHERE,
  canRequestTourismCare,
  openRequestWhere,
  requestChanged,
  TOURISM_MAX_OPEN_REQUESTS,
  TOURISM_OPEN_REQUEST_STATUSES,
  TOURISM_REQUEST_VISIBLE_DAYS,
  TOURISM_VISIBLE_REQUEST_STATUSES,
  type TourismProviderKind,
} from "./request-rules";
import { TOURISM_REQUEST_TEXT_VERSION } from "./request-text";

/* Requests to doctors, clinics and labs: written by staff, sent by the patient,
 * decided by the patient. What the provider does is in provider-desk.ts. */

const day = (d: Date | null) => d?.toISOString().slice(0, 10) ?? null;

export type TourismOptionDto = {
  id: string;
  service: string;
  minPaise: number;
  maxPaise: number;
  currency: string;
  included: string | null;
  notIncluded: string | null;
  earliestDate: string;
  stayDays: number | null;
  validUntil: string;
  note: string | null;
  createdAt: string;
  /** The last day to choose it has passed. */
  expired: boolean;
};

export type TourismQuestionDto = {
  id: string;
  question: string;
  answer: string | null;
  askedAt: string;
  answeredAt: string | null;
};

/** All that a provider gets about the patient, and what the patient agrees to. */
export type TourismRequestText = {
  reference: string;
  treatment: string | null;
  message: string | null;
  travelFrom: string | null;
  travelTo: string | null;
  preferredLanguage: string | null;
};

export type TourismRequestDto = TourismRequestText & {
  id: string;
  kind: TourismProviderKind;
  provider: {
    id: string;
    name: string;
    city: string | null;
    /** False once it is no longer verified: nothing can be sent or chosen. */
    active: boolean;
  };
  status: TourismRequestStatus;
  /** The provider can see it now, as far as time goes. */
  visible: boolean;
  recordsWanted: boolean;
  /** The patient shares records with them on this case now. */
  recordsShared: boolean;
  createdAt: string;
  approvedAt: string | null;
  visibleUntil: string | null;
  questions: TourismQuestionDto[];
  /** The current estimate, also the one chosen or refused. */
  option: TourismOptionDto | null;
};

export const TOURISM_REQUEST_INCLUDE = {
  doctorProfile: {
    select: {
      displayName: true,
      verificationStatus: true,
      user: { select: { name: true } },
      locations: { select: { city: true }, take: 1 },
    },
  },
  clinic: {
    select: {
      name: true,
      verificationStatus: true,
      isLab: true,
      branches: {
        where: { isActive: true },
        select: { city: true },
        orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }],
        take: 1,
      },
    },
  },
  questions: { orderBy: [{ askedAt: "asc" }, { id: "asc" }] },
  options: {
    where: { endedAt: null },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: 1,
  },
} satisfies Prisma.TourismProviderRequestInclude;

export type TourismRequestRow = Prisma.TourismProviderRequestGetPayload<{
  include: typeof TOURISM_REQUEST_INCLUDE;
}>;

export function toOptionDto(
  o: TourismRequestRow["options"][number],
  now: Date,
): TourismOptionDto {
  const validUntil = day(o.validUntil)!;
  return {
    id: o.id,
    service: o.service,
    minPaise: o.minPaise,
    maxPaise: o.maxPaise,
    currency: o.currency,
    included: o.included,
    notIncluded: o.notIncluded,
    earliestDate: day(o.earliestDate)!,
    stayDays: o.stayDays,
    validUntil,
    note: o.note,
    createdAt: o.createdAt.toISOString(),
    expired: validUntil < istDateString(now),
  };
}

export function toQuestionDto(
  q: TourismRequestRow["questions"][number],
): TourismQuestionDto {
  return {
    id: q.id,
    question: q.question,
    answer: q.answer,
    askedAt: q.askedAt.toISOString(),
    answeredAt: q.answeredAt?.toISOString() ?? null,
  };
}

export function toRequestText(row: TourismRequestRow): TourismRequestText {
  return {
    reference: row.reference,
    treatment: row.treatment,
    message: row.message,
    travelFrom: day(row.travelFrom),
    travelTo: day(row.travelTo),
    preferredLanguage: row.preferredLanguage,
  };
}

export function requestProviderName(row: {
  doctorProfile: { displayName: string | null; user: { name: string } } | null;
  clinic: { name: string } | null;
}): string {
  return (
    row.clinic?.name ??
    (row.doctorProfile?.displayName?.trim() ||
      row.doctorProfile?.user.name ||
      "")
  );
}

/** As ACTIVE_PROVIDER_WHERE, for a row already read. */
function isActive(row: TourismRequestRow): boolean {
  const { kind, doctorProfile, clinic } = row;
  if (kind === "DOCTOR")
    return doctorProfile?.verificationStatus === "APPROVED";
  return (
    clinic?.verificationStatus === "APPROVED" &&
    (kind !== "LAB" || clinic.isLab)
  );
}

function toRequestDto(
  row: TourismRequestRow,
  recordsShared: boolean,
  now: Date,
): TourismRequestDto {
  // An estimate that was taken back or is over is nobody's to weigh any more.
  const shown = ["OPTION", "CHOSEN", "NOT_CHOSEN"].includes(row.status);
  const [option] = row.options;
  return {
    id: row.id,
    kind: row.kind,
    provider: {
      id: row.doctorProfileId ?? row.clinicId ?? "",
      name: requestProviderName(row),
      city:
        row.clinic?.branches[0]?.city ??
        row.doctorProfile?.locations[0]?.city ??
        null,
      active: isActive(row),
    },
    status: row.status,
    ...toRequestText(row),
    visible:
      (TOURISM_VISIBLE_REQUEST_STATUSES as readonly string[]).includes(
        row.status,
      ) &&
      row.visibleUntil != null &&
      row.visibleUntil > now,
    recordsWanted: row.recordsWanted,
    recordsShared,
    createdAt: row.createdAt.toISOString(),
    approvedAt: row.approvedAt?.toISOString() ?? null,
    visibleUntil: row.visibleUntil?.toISOString() ?? null,
    questions: row.questions.map(toQuestionDto),
    option: shown && option ? toOptionDto(option, now) : null,
  };
}

/**
 * Every request of a case, newest first, for the patient, staff and helpers who
 * may see health details. Other helpers get none, and no hint that there are any.
 */
export async function listTourismRequests(
  db: PrismaClient,
  viewerUserId: string,
  caseId: string,
  now = new Date(),
): Promise<TourismRequestDto[]> {
  const { access } = await requireTourismAccess(db, viewerUserId, caseId);
  if (!access.seesHealthDetails) return [];
  const [rows, grants] = await Promise.all([
    db.tourismProviderRequest.findMany({
      where: { caseId },
      include: TOURISM_REQUEST_INCLUDE,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 100,
    }),
    // Not for helpers: with whom the patient shares records is not theirs to see.
    access.actor
      ? db.tourismConsentGrant.findMany({
          where: {
            caseId,
            revokedAt: null,
            expiresAt: { gt: now },
            records: { some: {} },
          },
          select: { recipientDoctorProfileId: true, recipientClinicId: true },
        })
      : [],
  ]);
  const shared = new Set(
    grants.map((g) => g.recipientDoctorProfileId ?? g.recipientClinicId),
  );
  return rows.map((r) =>
    toRequestDto(r, shared.has(r.doctorProfileId ?? r.clinicId), now),
  );
}

/* ---------------- Staff ---------------- */

export type TourismProviderHit = Omit<TourismRecipient, "kind"> & {
  kind: TourismProviderKind;
};

const LAB_WHERE = {
  isLab: true,
  verificationStatus: "APPROVED",
  isDemo: false,
  isSandbox: false,
  // Something to book, or a request would lead nowhere.
  labTests: { some: { isActive: true } },
} satisfies Prisma.ClinicWhereInput;

/**
 * Doctors, clinics and labs to ask, by part of the name: the verified ones from
 * the same search as record sharing, and partner labs with tests on sale.
 * Clinics and labs where nobody could answer are left out.
 */
export async function searchTourismProviders(
  db: PrismaClient,
  staffUserId: string,
  caseId: string,
  kind: TourismProviderKind,
  text: string,
): Promise<TourismProviderHit[]> {
  const { row } = await requireTourismStaff(db, staffUserId, caseId);
  if (kind !== "LAB") {
    const found = await searchTourismRecipients(
      db,
      row.patientUserId,
      kind === "DOCTOR" ? "doctor" : "clinic",
      text,
    );
    if (kind === "DOCTOR" || !found.length)
      return found.map((r) => ({ ...r, kind }));
    const staffed = await db.clinic.findMany({
      where: {
        id: { in: found.map((r) => r.id) },
        memberships: { some: TOURISM_CLINIC_STAFF },
      },
      select: { id: true },
    });
    const ids = new Set(staffed.map((c) => c.id));
    return found.filter((r) => ids.has(r.id)).map((r) => ({ ...r, kind }));
  }
  const q = text.trim().toLowerCase().slice(0, 60);
  if (q.length < 2 || !(await getLabsConfig(db)).labsEnabled) return [];
  const labs = await db.clinic.findMany({
    where: {
      ...LAB_WHERE,
      name: { contains: q, mode: "insensitive" },
      memberships: { some: TOURISM_CLINIC_STAFF },
    },
    select: {
      id: true,
      name: true,
      branches: { where: { isActive: true }, select: { city: true }, take: 1 },
    },
    orderBy: { id: "asc" },
    take: 40,
  });
  return labs
    .sort(
      (a, b) =>
        rank(a.name, q) - rank(b.name, q) || a.name.localeCompare(b.name),
    )
    .slice(0, 8)
    .map((c) => ({
      kind,
      id: c.id,
      name: c.name,
      speciality: null,
      city: c.branches[0]?.city ?? null,
      doctors: null,
    }));
}

export type TourismRequestInput = {
  kind: TourismProviderKind;
  providerId: string;
  /** Both go to the provider word for word, once the patient agrees. */
  treatment: string;
  message?: string | null;
  /** Add the travel dates or the language of the case, as they are now. */
  includeDates?: boolean;
  includeLanguage?: boolean;
  recordsWanted?: boolean;
  /** Made by the form: sending the same form twice makes one request. */
  idempotencyKey: string;
};

const REFERENCE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

function newReference(): string {
  let out = "TR-";
  for (let i = 0; i < 10; i++) {
    out += REFERENCE_ALPHABET[randomInt(REFERENCE_ALPHABET.length)];
  }
  return out;
}

/** A verified provider that is not on the case, or null. */
async function askableProvider(
  tx: Prisma.TransactionClient,
  row: TourismCase,
  kind: TourismProviderKind,
  id: string,
): Promise<{ id: string } | null> {
  if (kind === "DOCTOR") {
    const helpers = await tx.tourismCaseMember.findMany({
      where: { caseId: row.id, state: "ACCEPTED" },
      select: { userId: true },
    });
    return tx.doctorProfile.findFirst({
      where: {
        id,
        verificationStatus: "APPROVED",
        isDemo: false,
        userId: {
          notIn: [
            row.patientUserId,
            row.coordinatorUserId ?? "",
            ...helpers.map((m) => m.userId),
          ],
        },
      },
      select: { id: true },
    });
  }
  return tx.clinic.findFirst({
    where: {
      id,
      ...(kind === "LAB"
        ? LAB_WHERE
        : { verificationStatus: "APPROVED", isDemo: false, isSandbox: false }),
      memberships: { some: TOURISM_CLINIC_STAFF },
    },
    select: { id: true },
  });
}

/**
 * Staff write a request. It goes nowhere: the patient reads it first and sends
 * it, or not. The words cannot be changed afterwards, only taken back.
 */
export async function createTourismRequest(
  db: PrismaClient,
  staffUserId: string,
  caseId: string,
  input: TourismRequestInput,
  now = new Date(),
): Promise<{ id: string }> {
  const { row } = await requireTourismStaff(db, staffUserId, caseId);
  const treatment = readTourismText(input.treatment, "the treatment", 160);
  if (!treatment) tourismInvalid("Write what the request is about.");
  const message = readTourismText(input.message, "the message", 1000);
  if (!input.idempotencyKey || input.idempotencyKey.length > 100) {
    tourismInvalid("Refresh the page and try again.");
  }
  if (input.kind === "LAB" && !(await getLabsConfig(db)).labsEnabled) {
    tourismInvalid("Lab tests are switched off.");
  }

  const made = await db.$transaction(async (tx) => {
    await lockOpenTourismCase(tx, caseId);
    const before = await tx.tourismProviderRequest.findUnique({
      where: {
        caseId_idempotencyKey: { caseId, idempotencyKey: input.idempotencyKey },
      },
      select: { id: true },
    });
    if (before) return { id: before.id, isNew: false };
    const saved = await tx.tourismCase.findUniqueOrThrow({
      where: { id: caseId },
    });
    if (!canRequestTourismCare(saved.status)) {
      throw new AuthorizationError(
        "INVALID_STATE",
        'Set the case to "Finding doctors" before you write to providers.',
        409,
      );
    }
    const provider = await askableProvider(
      tx,
      saved,
      input.kind,
      input.providerId,
    );
    if (!provider) tourismInvalid("Choose a verified doctor, clinic or lab.");
    const to =
      input.kind === "DOCTOR"
        ? { doctorProfileId: provider.id }
        : { clinicId: provider.id };
    const open = await tx.tourismProviderRequest.findMany({
      where: { caseId, ...openRequestWhere(now) },
      select: { kind: true, doctorProfileId: true, clinicId: true },
    });
    if (
      open.some(
        (r) =>
          r.kind === input.kind &&
          (r.doctorProfileId ?? r.clinicId) === provider.id,
      )
    ) {
      throw new AuthorizationError(
        "ALREADY_ASKED",
        "There is already an open request to them. Take it back first.",
        409,
      );
    }
    if (open.length >= TOURISM_MAX_OPEN_REQUESTS) {
      throw new AuthorizationError(
        "LIMIT_REACHED",
        `A case can have ${TOURISM_MAX_OPEN_REQUESTS} open requests. Take one back first.`,
        409,
      );
    }
    const { id } = await tx.tourismProviderRequest.create({
      data: {
        ...to,
        reference: newReference(),
        caseId,
        kind: input.kind,
        createdByUserId: staffUserId,
        idempotencyKey: input.idempotencyKey,
        treatment,
        message,
        ...(input.includeDates
          ? { travelFrom: saved.travelFrom, travelTo: saved.travelTo }
          : {}),
        preferredLanguage: input.includeLanguage
          ? saved.preferredLanguage
          : null,
        // Labs cannot be given records: sharing is for verified doctors.
        recordsWanted: input.recordsWanted === true && input.kind !== "LAB",
      },
      select: { id: true },
    });
    await recordTourismEvent(tx, {
      caseId,
      actorUserId: staffUserId,
      type: "request_created",
      data: { requestId: id, kind: input.kind },
      visibility: "PATIENT",
    });
    return { id, isNew: true };
  });
  if (made.isNew) {
    await sendTourismNotice(db, row.patientUserId, "requestToApprove", row);
  }
  return { id: made.id };
}

/** Staff take a request back, at any point before the patient has chosen. */
export async function withdrawTourismRequest(
  db: PrismaClient,
  staffUserId: string,
  requestId: string,
  now = new Date(),
): Promise<{ ok: true }> {
  const caseId = await caseOf(db, requestId);
  await requireTourismStaff(db, staffUserId, caseId);
  await db.$transaction(async (tx) => {
    await lockOpenTourismCase(tx, caseId);
    await move(tx, requestId, TOURISM_OPEN_REQUEST_STATUSES, {
      status: "WITHDRAWN",
      decidedAt: now,
    });
    await recordTourismEvent(tx, {
      caseId,
      actorUserId: staffUserId,
      type: "request_withdrawn",
      data: { requestId },
      visibility: "PATIENT",
    });
  });
  return { ok: true };
}

/* ---------------- The patient ---------------- */

/** Missing and not theirs give the same answer, as for a case. */
async function caseOf(db: PrismaClient, requestId: string): Promise<string> {
  await assertTourismOn(db);
  const found = await db.tourismProviderRequest.findUnique({
    where: { id: requestId },
    select: { caseId: true },
  });
  return found?.caseId ?? notFound();
}

/** Only while the request is in one of these statuses; else it has changed. */
export async function move(
  tx: Prisma.TransactionClient,
  requestId: string,
  from: readonly TourismRequestStatus[],
  data: Prisma.TourismProviderRequestUpdateManyMutationInput,
): Promise<void> {
  const { count } = await tx.tourismProviderRequest.updateMany({
    where: { id: requestId, status: { in: [...from] } },
    data,
  });
  if (count === 0) requestChanged();
}

/** The patient themselves: not staff, not a helper. */
export async function requirePatientRequest(
  db: PrismaClient,
  patientUserId: string,
  requestId: string,
): Promise<TourismCase> {
  const caseId = await caseOf(db, requestId);
  const { row, access } = await requireTourismAccess(db, patientUserId, caseId);
  if (access.actor !== "patient") denyTourismAction();
  return row;
}

async function tellCoordinator(db: PrismaClient, row: TourismCase) {
  if (
    row.coordinatorUserId &&
    (await canBeTourismCoordinator(db, row.coordinatorUserId))
  ) {
    await sendTourismNotice(
      db,
      row.coordinatorUserId,
      "patientChoiceForStaff",
      row,
    );
  }
}

/**
 * The patient agrees that this provider gets exactly this text, or says no.
 * Nothing about the patient has reached the provider before this.
 */
export async function answerTourismRequestApproval(
  db: PrismaClient,
  patientUserId: string,
  requestId: string,
  input:
    { send: true; textVersion: string; textLanguage: string } | { send: false },
  now = new Date(),
): Promise<{ ok: true }> {
  const row = await requirePatientRequest(db, patientUserId, requestId);
  if (input.send) {
    if (input.textVersion !== TOURISM_REQUEST_TEXT_VERSION) {
      throw new AuthorizationError(
        "INVALID_STATE",
        "The text has changed. Refresh and read it again.",
        409,
      );
    }
    if (!(LOCALES as readonly string[]).includes(input.textLanguage)) {
      tourismInvalid("The language of the text is missing.");
    }
  }
  const to = await db.$transaction(async (tx) => {
    await lockOpenTourismCase(tx, row.id);
    if (!input.send) {
      await move(tx, requestId, ["AWAITING_APPROVAL"], {
        status: "REFUSED",
        decidedAt: now,
      });
    } else {
      const { status } = await tx.tourismCase.findUniqueOrThrow({
        where: { id: row.id },
        select: { status: true },
      });
      // A paused case sends nothing new.
      if (status === "PAUSED") requestChanged();
      await requireActiveProvider(tx, requestId);
      const lastDay = istDateString(now, TOURISM_REQUEST_VISIBLE_DAYS);
      await move(tx, requestId, ["AWAITING_APPROVAL"], {
        status: "SENT",
        approvedAt: now,
        approvedTextVersion: input.textVersion,
        approvedLanguage: input.textLanguage,
        visibleUntil: new Date(istDayRange(lastDay).end.getTime() - 1),
      });
    }
    await recordTourismEvent(tx, {
      caseId: row.id,
      actorUserId: patientUserId,
      type: input.send ? "request_approved" : "request_refused",
      data: { requestId },
      visibility: "PATIENT",
    });
    return tx.tourismProviderRequest.findUniqueOrThrow({
      where: { id: requestId },
      select: { doctorProfileId: true, clinicId: true },
    });
  });
  await Promise.all([
    input.send && noticeTourismRequest(db, to),
    tellCoordinator(db, row),
  ]);
  return { ok: true };
}

/** For the approval text: "until ... at the latest", as YYYY-MM-DD (IST). */
export function tourismRequestLastDay(now = new Date()): string {
  return istDateString(now, TOURISM_REQUEST_VISIBLE_DAYS);
}

/** Suspended or no longer a lab: nothing goes to them and nothing is chosen. */
async function requireActiveProvider(
  tx: Prisma.TransactionClient,
  requestId: string,
) {
  const active = await tx.tourismProviderRequest.findFirst({
    where: { AND: [{ id: requestId }, ACTIVE_PROVIDER_WHERE] },
    select: { id: true },
  });
  if (!active) {
    throw new AuthorizationError(
      "PROVIDER_UNAVAILABLE",
      "They are not available on DoctorX right now.",
      409,
    );
  }
}

/** The patient takes the approval back: the provider sees nothing from then on. */
export async function takeBackTourismRequest(
  db: PrismaClient,
  patientUserId: string,
  requestId: string,
  now = new Date(),
): Promise<{ ok: true }> {
  const row = await requirePatientRequest(db, patientUserId, requestId);
  await db.$transaction(async (tx) => {
    await lockOpenTourismCase(tx, row.id);
    await move(tx, requestId, TOURISM_VISIBLE_REQUEST_STATUSES, {
      status: "WITHDRAWN",
      decidedAt: now,
    });
    await recordTourismEvent(tx, {
      caseId: row.id,
      actorUserId: patientUserId,
      type: "request_taken_back",
      data: { requestId },
      visibility: "PATIENT",
    });
  });
  await tellCoordinator(db, row);
  return { ok: true };
}

/** The patient's own words, sent to the provider as they are. */
export async function answerTourismQuestion(
  db: PrismaClient,
  patientUserId: string,
  requestId: string,
  input: { questionId: string; answer: string },
  now = new Date(),
): Promise<{ ok: true }> {
  const row = await requirePatientRequest(db, patientUserId, requestId);
  const answer = readTourismText(input.answer, "your answer", 1000);
  if (!answer) tourismInvalid("Write your answer first.");
  const to = await db.$transaction(async (tx) => {
    await lockOpenTourismCase(tx, row.id);
    await requireActiveProvider(tx, requestId);
    await move(tx, requestId, ["QUESTION"], { status: "SENT" });
    const { count } = await tx.tourismProviderQuestion.updateMany({
      where: { id: input.questionId, requestId, answeredAt: null },
      data: { answer, answeredAt: now },
    });
    if (count === 0) requestChanged();
    await recordTourismEvent(tx, {
      caseId: row.id,
      actorUserId: patientUserId,
      type: "request_answered",
      data: { requestId, questionId: input.questionId },
      visibility: "PATIENT",
    });
    return tx.tourismProviderRequest.findUniqueOrThrow({
      where: { id: requestId },
      select: { doctorProfileId: true, clinicId: true, visibleUntil: true },
    });
  });
  if (to.visibleUntil && to.visibleUntil > now) {
    await noticeTourismRequest(db, to);
  }
  return { ok: true };
}

/** One doctor or clinic, and one lab, can be chosen at a time. */
const sameChoice = (kind: TourismProviderKind): TourismProviderKind[] =>
  kind === "LAB" ? ["LAB"] : ["DOCTOR", "CLINIC"];

/**
 * The patient chooses an estimate, says no to it, or takes a choice back.
 * `optionId` is the one on the screen, so a price changed a moment ago is not
 * chosen by accident. Choosing books, confirms and charges nothing, and does
 * not move the case.
 */
export async function decideTourismOption(
  db: PrismaClient,
  patientUserId: string,
  requestId: string,
  input: { answer: "choose" | "decline" | "undo"; optionId: string },
  at?: Date,
): Promise<{ ok: true }> {
  const row = await requirePatientRequest(db, patientUserId, requestId);
  const { answer, optionId } = input;
  const changed = await db.$transaction(async (tx) => {
    await lockOpenTourismCase(tx, row.id);
    // Read after the lock, so waiting for it does not stretch the last day.
    const now = at ?? new Date();
    const request = await tx.tourismProviderRequest.findUniqueOrThrow({
      where: { id: requestId },
      include: { options: TOURISM_REQUEST_INCLUDE.options },
    });
    const [option] = request.options;
    if (option?.id !== optionId) requestChanged();
    if (answer === "choose") {
      if (request.status === "CHOSEN") return false;
      await requireActiveProvider(tx, requestId);
      if (
        day(option.validUntil)! < istDateString(now) ||
        !request.visibleUntil ||
        request.visibleUntil <= now
      ) {
        throw new AuthorizationError(
          "OPTION_EXPIRED",
          "This estimate is no longer valid. Ask for a new one.",
          409,
        );
      }
      const other = await tx.tourismProviderRequest.findFirst({
        where: {
          caseId: row.id,
          status: "CHOSEN",
          kind: { in: sameChoice(request.kind) },
        },
        select: { id: true },
      });
      if (other) {
        throw new AuthorizationError(
          "ALREADY_CHOSEN",
          "You already chose an option. Take that choice back first.",
          409,
        );
      }
      await move(tx, requestId, ["OPTION"], {
        status: "CHOSEN",
        decidedAt: now,
      });
    } else if (answer === "decline") {
      await move(tx, requestId, ["OPTION"], {
        status: "NOT_CHOSEN",
        decidedAt: now,
      });
    } else {
      await move(tx, requestId, ["CHOSEN"], {
        status: "OPTION",
        decidedAt: null,
      });
    }
    await recordTourismEvent(tx, {
      caseId: row.id,
      actorUserId: patientUserId,
      type: (
        {
          choose: "option_chosen",
          decline: "option_refused",
          undo: "option_unchosen",
        } as const
      )[answer],
      data: { requestId, optionId },
      visibility: "PATIENT",
    });
    return true;
  });
  if (changed) await tellCoordinator(db, row);
  return { ok: true };
}
