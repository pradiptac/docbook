import type { Prisma, PrismaClient } from "@docbook/database";
import { isValidIsoDate } from "../appointments/time";
import { AuthorizationError } from "../authz/permissions";
import { dateOnly, istDateString } from "../engagement/dates";
import {
  canBeTourismCoordinator,
  lockTourismCase,
  TOURISM_CLINIC_STAFF,
} from "./access";
import { assertTourismOn, getTourismConfig } from "./config";
import { recordTourismEvent, type TourismEventType } from "./events";
import { readTourismText, tourismInvalid } from "./input";
import { sendTourismNotice } from "./notices";
import {
  providerRequestWhere,
  requestChanged,
  TOURISM_MAX_PRICE_PAISE,
  TOURISM_MAX_QUESTIONS,
  TOURISM_OPTION_MAX_DAYS,
  visibleRequestWhere,
  type TourismProviderKind,
} from "./request-rules";
import {
  move,
  requestProviderName,
  TOURISM_REQUEST_INCLUDE,
  toOptionDto,
  toQuestionDto,
  toRequestText,
  type TourismOptionDto,
  type TourismQuestionDto,
  type TourismRequestRow,
  type TourismRequestText,
} from "./requests";

/* What a doctor, clinic or lab sees and answers. They get the text the patient
 * agreed to and their own answers: not the case, the patient's name or contact
 * details, the coordinator, helpers, or that others were asked. */

/** The same answer for missing, someone else's, taken back, closed or off. */
function notFound(): never {
  throw new AuthorizationError("NOT_FOUND", "Not found.", 404);
}

export type TourismProviderArea = "doctor" | "clinic";

export type TourismProviderRequestDto = TourismRequestText & {
  id: string;
  kind: TourismProviderKind;
  /** The doctor, clinic or lab that was asked. */
  askedName: string;
  status: "SENT" | "QUESTION" | "OPTION" | "CHOSEN";
  receivedAt: string;
  visibleUntil: string;
  questions: TourismQuestionDto[];
  option: TourismOptionDto | null;
  /** Doctors: consents on their shared records page that belong to this. */
  sharedRecords: string[];
};

const areaWhere = (
  area: TourismProviderArea,
): Prisma.TourismProviderRequestWhereInput =>
  area === "doctor" ? { kind: "DOCTOR" } : { kind: { in: ["CLINIC", "LAB"] } };

/**
 * For the menu: does this account have a request right now? One query from an
 * indexed user id, and none beyond the cached switch while that is off.
 */
export async function hasTourismRequests(
  db: PrismaClient,
  userId: string,
  area: TourismProviderArea,
  now = new Date(),
): Promise<boolean> {
  if (!(await getTourismConfig(db)).enabled) return false;
  const visible = visibleRequestWhere(now);
  const hit =
    area === "doctor"
      ? await db.doctorProfile.findFirst({
          where: {
            userId,
            verificationStatus: "APPROVED",
            tourismRequests: { some: visible },
          },
          select: { id: true },
        })
      : await db.clinicMembership.findFirst({
          where: {
            userId,
            ...TOURISM_CLINIC_STAFF,
            clinic: {
              verificationStatus: "APPROVED",
              OR: [
                { tourismRequests: { some: { ...visible, kind: "CLINIC" } } },
                {
                  isLab: true,
                  tourismRequests: { some: { ...visible, kind: "LAB" } },
                },
              ],
            },
          },
          select: { id: true },
        });
  return hit != null;
}

export async function listTourismRequestsForProvider(
  db: PrismaClient,
  viewerUserId: string,
  area: TourismProviderArea,
  now = new Date(),
): Promise<TourismProviderRequestDto[]> {
  await assertTourismOn(db);
  const rows = await db.tourismProviderRequest.findMany({
    where: { AND: [providerRequestWhere(viewerUserId, now), areaWhere(area)] },
    include: TOURISM_REQUEST_INCLUDE,
    orderBy: [{ approvedAt: "desc" }, { id: "desc" }],
    take: 100,
  });
  const asked = rows.filter((r) => r.doctorProfileId);
  const grants = asked.length
    ? await db.tourismConsentGrant.findMany({
        where: {
          caseId: { in: asked.map((r) => r.caseId) },
          recipientDoctorProfileId: {
            in: asked.map((r) => r.doctorProfileId!),
          },
          revokedAt: null,
          expiresAt: { gt: now },
          records: { some: {} },
        },
        select: { id: true, caseId: true },
        orderBy: { grantedAt: "asc" },
      })
    : [];
  return rows.map((r) => toProviderDto(r, grants, now));
}

function toProviderDto(
  r: TourismRequestRow,
  grants: { id: string; caseId: string }[],
  now: Date,
): TourismProviderRequestDto {
  const [option] = r.options;
  return {
    id: r.id,
    kind: r.kind,
    askedName: requestProviderName(r),
    status: r.status as TourismProviderRequestDto["status"],
    ...toRequestText(r),
    receivedAt: r.approvedAt!.toISOString(),
    visibleUntil: r.visibleUntil!.toISOString(),
    questions: r.questions.map(toQuestionDto),
    option: option ? toOptionDto(option, now) : null,
    sharedRecords: r.doctorProfileId
      ? grants.filter((g) => g.caseId === r.caseId).map((g) => g.id)
      : [],
  };
}

type Answer = {
  type: TourismEventType & (`request_${string}` | `option_${string}`);
  data: { requestId: string; optionId: string } & { questionId: string };
};

/**
 * One answer from a provider. The access rule is read again after the case lock,
 * so an answer cannot follow a withdrawal, a suspension or a closed case.
 */
async function answer(
  db: PrismaClient,
  viewerUserId: string,
  requestId: string,
  now: Date,
  change: (
    tx: Prisma.TransactionClient,
    request: TourismRequestRow,
  ) => Promise<{ type: Answer["type"]; ids: Partial<Answer["data"]> }>,
): Promise<void> {
  await assertTourismOn(db);
  const where = {
    AND: [{ id: requestId }, providerRequestWhere(viewerUserId, now)],
  };
  const row = await db.$transaction(async (tx) => {
    const found = await tx.tourismProviderRequest.findFirst({
      where,
      select: { caseId: true },
    });
    if (!found) notFound();
    await lockTourismCase(tx, found.caseId);
    const request = await tx.tourismProviderRequest.findFirst({
      where,
      include: TOURISM_REQUEST_INCLUDE,
    });
    if (!request) notFound();
    const { type, ids } = await change(tx, request);
    await recordTourismEvent(tx, {
      caseId: found.caseId,
      actorUserId: viewerUserId,
      type,
      data: { requestId, ...ids } as Answer["data"],
      visibility: "PATIENT",
    });
    return tx.tourismCase.findUniqueOrThrow({ where: { id: found.caseId } });
  });
  await Promise.all([
    sendTourismNotice(db, row.patientUserId, "providerAnswer", row),
    row.coordinatorUserId &&
      (await canBeTourismCoordinator(db, row.coordinatorUserId)) &&
      sendTourismNotice(
        db,
        row.coordinatorUserId,
        "providerAnswerForStaff",
        row,
      ),
  ]);
}

export type TourismOptionInput = {
  service: string;
  /** Whole paise. */
  minPaise: number;
  maxPaise: number;
  included?: string | null;
  notIncluded?: string | null;
  /** YYYY-MM-DD, IST days. */
  earliestDate: string;
  stayDays?: number | null;
  validUntil: string;
  note?: string | null;
};

function readOption(input: TourismOptionInput, now: Date) {
  const service = readTourismText(input.service, "the treatment", 160);
  if (!service) tourismInvalid("Write the treatment or service.");
  const { minPaise, maxPaise } = input;
  if (
    !Number.isInteger(minPaise) ||
    !Number.isInteger(maxPaise) ||
    minPaise < 100 ||
    maxPaise > TOURISM_MAX_PRICE_PAISE
  ) {
    tourismInvalid("Enter the lowest and the highest price.");
  }
  if (maxPaise < minPaise) {
    tourismInvalid("The highest price must not be below the lowest.");
  }
  const today = istDateString(now);
  const last = istDateString(now, TOURISM_OPTION_MAX_DAYS);
  if (!isValidIsoDate(input.earliestDate) || input.earliestDate < today) {
    tourismInvalid("Choose today or a later date.");
  }
  if (
    !isValidIsoDate(input.validUntil) ||
    input.validUntil < today ||
    input.validUntil > last
  ) {
    tourismInvalid(
      `Choose a "valid until" date within ${TOURISM_OPTION_MAX_DAYS} days.`,
    );
  }
  const stayDays = input.stayDays ?? null;
  if (
    stayDays !== null &&
    (!Number.isInteger(stayDays) || stayDays < 0 || stayDays > 365)
  ) {
    tourismInvalid("Enter a stay of 0 to 365 days.");
  }
  return {
    service,
    minPaise,
    maxPaise,
    included: readTourismText(input.included, "what is included", 1000),
    notIncluded: readTourismText(
      input.notIncluded,
      "what is not included",
      1000,
    ),
    earliestDate: dateOnly(input.earliestDate),
    stayDays,
    validUntil: dateOnly(input.validUntil),
    note: readTourismText(input.note, "the note", 1000),
  };
}

async function endOption(
  tx: Prisma.TransactionClient,
  optionId: string,
  now: Date,
) {
  const { count } = await tx.tourismProviderOption.updateMany({
    where: { id: optionId, endedAt: null },
    data: { endedAt: now },
  });
  if (count === 0) requestChanged();
}

/**
 * Send an estimate, or replace the one there. `replaces` is the estimate on the
 * provider's screen (null for none), so a second click or a colleague's change
 * is noticed. Not possible once the patient has chosen.
 */
export async function sendTourismOption(
  db: PrismaClient,
  viewerUserId: string,
  requestId: string,
  input: TourismOptionInput & { replaces: string | null },
  now = new Date(),
): Promise<{ ok: true }> {
  const data = readOption(input, now);
  await answer(db, viewerUserId, requestId, now, async (tx, request) => {
    const [current] = request.options;
    if ((current?.id ?? null) !== input.replaces) requestChanged();
    await move(tx, requestId, ["SENT", "QUESTION", "OPTION"], {
      status: "OPTION",
    });
    if (current) await endOption(tx, current.id, now);
    const { id } = await tx.tourismProviderOption.create({
      data: { ...data, requestId, createdByUserId: viewerUserId },
      select: { id: true },
    });
    return {
      type: current ? "option_changed" : "option_sent",
      ids: { optionId: id },
    };
  });
  return { ok: true };
}

/** Take the estimate back. The request stays open for another one. */
export async function withdrawTourismOption(
  db: PrismaClient,
  viewerUserId: string,
  requestId: string,
  optionId: string,
  now = new Date(),
): Promise<{ ok: true }> {
  await answer(db, viewerUserId, requestId, now, async (tx, request) => {
    if (request.options[0]?.id !== optionId) requestChanged();
    await move(tx, requestId, ["OPTION"], { status: "SENT" });
    await endOption(tx, optionId, now);
    return { type: "option_withdrawn", ids: { optionId } };
  });
  return { ok: true };
}

/** Ask the patient something before answering. One question at a time. */
export async function askTourismPatient(
  db: PrismaClient,
  viewerUserId: string,
  requestId: string,
  question: string,
  now = new Date(),
): Promise<{ ok: true }> {
  const text = readTourismText(question, "the question", 500);
  if (!text) tourismInvalid("Write the question first.");
  await answer(db, viewerUserId, requestId, now, async (tx, request) => {
    if (request.questions.length >= TOURISM_MAX_QUESTIONS) {
      throw new AuthorizationError(
        "LIMIT_REACHED",
        `You can ask up to ${TOURISM_MAX_QUESTIONS} questions.`,
        409,
      );
    }
    await move(tx, requestId, ["SENT"], { status: "QUESTION" });
    const { id } = await tx.tourismProviderQuestion.create({
      data: { requestId, question: text, askedAt: now },
      select: { id: true },
    });
    return { type: "request_asked", ids: { questionId: id } };
  });
  return { ok: true };
}

/** Say no. The request leaves their list, as they no longer need it. */
export async function declineTourismRequest(
  db: PrismaClient,
  viewerUserId: string,
  requestId: string,
  now = new Date(),
): Promise<{ ok: true }> {
  await answer(db, viewerUserId, requestId, now, async (tx, request) => {
    await move(tx, requestId, ["SENT", "QUESTION", "OPTION"], {
      status: "DECLINED",
      decidedAt: now,
    });
    if (request.options[0]) await endOption(tx, request.options[0].id, now);
    return { type: "request_declined", ids: {} };
  });
  return { ok: true };
}
