import type {
  Prisma,
  PrismaClient,
  TourismPartnerProgress,
  TourismPartnerType,
} from "@docbook/database";
import { isValidIsoDate } from "../appointments/time";
import { AuthorizationError } from "../authz/permissions";
import { dateOnly, istDateString } from "../engagement/dates";
import { canBeTourismCoordinator, lockTourismCase } from "./access";
import { assertTourismOn } from "./config";
import { recordTourismEvent, type TourismEventType } from "./events";
import { readTourismText, tourismInvalid } from "./input";
import { sendTourismNotice } from "./notices";
import {
  movePartnerRequest,
  toPartnerQuestionDto,
  toPartnerText,
  toQuoteDto,
  TOURISM_PARTNER_REQUEST_INCLUDE,
  type TourismPartnerQuestionDto,
  type TourismPartnerRequestRow,
  type TourismPartnerText,
  type TourismQuoteDto,
} from "./partner-requests";
import {
  ACTIVE_PARTNER_WHERE,
  lockTourismPartner,
  NO_PHONE,
  partnerRequestWhere,
  TOURISM_PARTNER_MAX_QUESTIONS,
  TOURISM_QUOTE_MAX_DAYS,
} from "./partner-rules";
import { requestChanged, TOURISM_MAX_PRICE_PAISE } from "./request-rules";

/* What a travel partner sees and answers: the text the patient agreed to and
 * their own answers. Not the case, treatment, patient's name, doctors,
 * coordinator, helpers, trip plan, or that others were asked. */

/** The same answer for missing, someone else's, taken back, closed, suspended or off. */
function notFound(): never {
  throw new AuthorizationError("NOT_FOUND", "Not found.", 404);
}

export type TourismPartnerDeskRequestDto = TourismPartnerText & {
  id: string;
  status: "SENT" | "QUESTION" | "QUOTE" | "CHOSEN";
  receivedAt: string;
  visibleUntil: string;
  questions: TourismPartnerQuestionDto[];
  quote: TourismQuoteDto | null;
  progress: TourismPartnerProgress | null;
  bookingReference: string | null;
  cannotReason: string | null;
  /** Only while the patient lets this partner have it. */
  phone: string | null;
};

/** What a partner recorded on a request they no longer see. Nothing from the patient. */
export type TourismPartnerPastDto = {
  reference: string;
  service: TourismPartnerType;
  quote: TourismQuoteDto;
  progress: TourismPartnerProgress | null;
  bookingReference: string | null;
  cannotReason: string | null;
};

/** Also keeps a page or route from someone who is not a partner now. */
async function requirePartner(db: PrismaClient, viewerUserId: string) {
  await assertTourismOn(db);
  const partner = await db.tourismPartner.findFirst({
    where: { ownerUserId: viewerUserId, ...ACTIVE_PARTNER_WHERE },
    select: { id: true, businessName: true },
  });
  return partner ?? notFound();
}

export async function listTourismRequestsForPartner(
  db: PrismaClient,
  viewerUserId: string,
  now = new Date(),
): Promise<{
  businessName: string;
  requests: TourismPartnerDeskRequestDto[];
  past: TourismPartnerPastDto[];
}> {
  const partner = await requirePartner(db, viewerUserId);
  const visible = partnerRequestWhere(viewerUserId, now);
  const [rows, past] = await Promise.all([
    db.tourismPartnerRequest.findMany({
      where: visible,
      include: TOURISM_PARTNER_REQUEST_INCLUDE,
      orderBy: [{ approvedAt: "desc" }, { id: "desc" }],
      take: 100,
    }),
    db.tourismPartnerRequest.findMany({
      where: {
        partnerId: partner.id,
        quotes: { some: {} },
        NOT: visible,
      },
      select: {
        reference: true,
        service: true,
        progress: true,
        bookingReference: true,
        cannotReason: true,
        quotes: { orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 1 },
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 50,
    }),
  ]);
  return {
    businessName: partner.businessName ?? "",
    requests: rows.map((r) => toDeskDto(r, now)),
    past: past.map(({ quotes, ...own }) => ({
      ...own,
      quote: toQuoteDto(quotes[0]!, now),
    })),
  };
}

function toDeskDto(
  r: TourismPartnerRequestRow,
  now: Date,
): TourismPartnerDeskRequestDto {
  const [quote] = r.quotes;
  return {
    id: r.id,
    ...toPartnerText(r),
    status: r.status as TourismPartnerDeskRequestDto["status"],
    receivedAt: r.approvedAt!.toISOString(),
    visibleUntil: r.visibleUntil!.toISOString(),
    questions: r.questions.map(toPartnerQuestionDto),
    quote: quote ? toQuoteDto(quote, now) : null,
    progress: r.progress,
    bookingReference: r.bookingReference,
    cannotReason: r.cannotReason,
    phone: r.status === "CHOSEN" ? r.sharedPhone : null,
  };
}

/**
 * One answer from a partner. The access rule is read again after the locks, so
 * an answer cannot follow a withdrawal, a suspension or a closed case.
 */
async function answer(
  db: PrismaClient,
  viewerUserId: string,
  requestId: string,
  now: Date,
  change: (
    tx: Prisma.TransactionClient,
    request: TourismPartnerRequestRow,
  ) => Promise<{ type: TourismEventType; ids?: Record<string, string> }>,
): Promise<{ ok: true }> {
  await assertTourismOn(db);
  const where = {
    AND: [{ id: requestId }, partnerRequestWhere(viewerUserId, now)],
  };
  const row = await db.$transaction(async (tx) => {
    const found = await tx.tourismPartnerRequest.findFirst({
      where,
      select: { caseId: true, partnerId: true },
    });
    if (!found) notFound();
    await lockTourismCase(tx, found.caseId);
    await lockTourismPartner(tx, found.partnerId);
    const request = await tx.tourismPartnerRequest.findFirst({
      where,
      include: TOURISM_PARTNER_REQUEST_INCLUDE,
    });
    if (!request) notFound();
    const { type, ids } = await change(tx, request);
    await recordTourismEvent(tx, {
      caseId: found.caseId,
      actorUserId: viewerUserId,
      type: type as "partner_declined",
      data: { requestId, ...ids },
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
  return { ok: true };
}

export type TourismQuoteInput = {
  /** Whole paise, for everything that is included. */
  totalPaise: number;
  /** YYYY-MM-DD. */
  dateFrom: string;
  dateTo: string;
  validUntil: string;
  included: string;
  notIncluded?: string | null;
  cancellation: string;
};

function readQuote(input: TourismQuoteInput, now: Date) {
  const { totalPaise, dateFrom, dateTo, validUntil } = input;
  if (
    !Number.isInteger(totalPaise) ||
    totalPaise < 100 ||
    totalPaise > TOURISM_MAX_PRICE_PAISE
  ) {
    tourismInvalid("Enter the total price.");
  }
  const today = istDateString(now);
  if (
    !isValidIsoDate(dateFrom) ||
    !isValidIsoDate(dateTo) ||
    dateFrom < today ||
    dateTo < dateFrom
  ) {
    tourismInvalid("Check the dates.");
  }
  if (
    !isValidIsoDate(validUntil) ||
    validUntil < today ||
    validUntil > istDateString(now, TOURISM_QUOTE_MAX_DAYS)
  ) {
    tourismInvalid(
      `Choose a "valid until" date within ${TOURISM_QUOTE_MAX_DAYS} days.`,
    );
  }
  const included = readTourismText(input.included, "what is included", 1000);
  if (!included) tourismInvalid("Write what is included.");
  const cancellation = readTourismText(
    input.cancellation,
    "the cancellation terms",
    1000,
  );
  if (!cancellation) tourismInvalid("Write your cancellation terms.");
  return {
    totalPaise,
    dateFrom: dateOnly(dateFrom),
    dateTo: dateOnly(dateTo),
    validUntil: dateOnly(validUntil),
    included,
    notIncluded: readTourismText(
      input.notIncluded,
      "what is not included",
      1000,
    ),
    cancellation,
  };
}

async function endQuote(
  tx: Prisma.TransactionClient,
  quoteId: string,
  now: Date,
) {
  const { count } = await tx.tourismPartnerQuote.updateMany({
    where: { id: quoteId, endedAt: null },
    data: { endedAt: now },
  });
  if (count === 0) requestChanged();
}

/**
 * Send a quote, or replace the one there. `replaces` is the quote on the
 * partner's screen (null for none). Not possible once the patient has chosen.
 */
export async function sendTourismQuote(
  db: PrismaClient,
  viewerUserId: string,
  requestId: string,
  input: TourismQuoteInput & { replaces: string | null },
  now = new Date(),
): Promise<{ ok: true }> {
  const data = readQuote(input, now);
  return answer(db, viewerUserId, requestId, now, async (tx, request) => {
    const [current] = request.quotes;
    if ((current?.id ?? null) !== input.replaces) requestChanged();
    await movePartnerRequest(tx, requestId, ["SENT", "QUESTION", "QUOTE"], {
      status: "QUOTE",
    });
    if (current) await endQuote(tx, current.id, now);
    const { id } = await tx.tourismPartnerQuote.create({
      data: { ...data, requestId },
      select: { id: true },
    });
    return {
      type: current ? "partner_quote_changed" : "partner_quote_sent",
      ids: { quoteId: id },
    };
  });
}

/** Take the quote back. The request stays open for another one. */
export async function withdrawTourismQuote(
  db: PrismaClient,
  viewerUserId: string,
  requestId: string,
  quoteId: string,
  now = new Date(),
): Promise<{ ok: true }> {
  return answer(db, viewerUserId, requestId, now, async (tx, request) => {
    if (request.quotes[0]?.id !== quoteId) requestChanged();
    await movePartnerRequest(tx, requestId, ["QUOTE"], { status: "SENT" });
    await endQuote(tx, quoteId, now);
    return { type: "partner_quote_withdrawn", ids: { quoteId } };
  });
}

/** Ask the patient something before quoting. One question at a time. */
export async function askTourismPatientAsPartner(
  db: PrismaClient,
  viewerUserId: string,
  requestId: string,
  question: string,
  now = new Date(),
): Promise<{ ok: true }> {
  const text = readTourismText(question, "the question", 500);
  if (!text) tourismInvalid("Write the question first.");
  return answer(db, viewerUserId, requestId, now, async (tx, request) => {
    if (request.questions.length >= TOURISM_PARTNER_MAX_QUESTIONS) {
      throw new AuthorizationError(
        "LIMIT_REACHED",
        `You can ask up to ${TOURISM_PARTNER_MAX_QUESTIONS} questions.`,
        409,
      );
    }
    await movePartnerRequest(tx, requestId, ["SENT"], { status: "QUESTION" });
    const { id } = await tx.tourismPartnerQuestion.create({
      data: { requestId, question: text, askedAt: now },
      select: { id: true },
    });
    return { type: "partner_asked", ids: { questionId: id } };
  });
}

/** Say no. The request leaves their list, as they no longer need it. */
export async function declineTourismPartnerRequest(
  db: PrismaClient,
  viewerUserId: string,
  requestId: string,
  now = new Date(),
): Promise<{ ok: true }> {
  return answer(db, viewerUserId, requestId, now, async (tx, request) => {
    await movePartnerRequest(tx, requestId, ["SENT", "QUESTION", "QUOTE"], {
      status: "DECLINED",
      decidedAt: now,
    });
    if (request.quotes[0]) await endQuote(tx, request.quotes[0].id, now);
    return { type: "partner_declined" };
  });
}

const NEXT: Record<
  TourismPartnerProgress | "NONE",
  readonly TourismPartnerProgress[]
> = {
  NONE: ["CONFIRMED", "CANNOT"],
  CONFIRMED: ["IN_PROGRESS", "CANNOT"],
  IN_PROGRESS: ["DONE", "CANNOT"],
  DONE: [],
  CANNOT: [],
};

export const nextTourismProgress = (from: TourismPartnerProgress | null) =>
  NEXT[from ?? "NONE"];

/**
 * How far a chosen partner is. `from` is what is on the screen. The end, done or
 * not possible, takes the patient's number away.
 */
export async function updateTourismProgress(
  db: PrismaClient,
  viewerUserId: string,
  requestId: string,
  input: {
    from: TourismPartnerProgress | null;
    to: TourismPartnerProgress;
    bookingReference?: string | null;
    reason?: string | null;
  },
  now = new Date(),
): Promise<{ ok: true }> {
  const { from, to } = input;
  if (!nextTourismProgress(from)?.includes(to)) requestChanged();
  const bookingReference =
    to === "CONFIRMED"
      ? readTourismText(input.bookingReference, "the booking reference", 60)
      : null;
  if (to === "CONFIRMED" && !bookingReference) {
    tourismInvalid("Enter your booking reference.");
  }
  const cannotReason =
    to === "CANNOT" ? readTourismText(input.reason, "the reason", 500) : null;
  if (to === "CANNOT" && !cannotReason) {
    tourismInvalid("Write why. The patient reads it.");
  }
  return answer(db, viewerUserId, requestId, now, async (tx, request) => {
    if (request.status !== "CHOSEN" || request.progress !== from) {
      requestChanged();
    }
    await tx.tourismPartnerRequest.update({
      where: { id: requestId },
      data: {
        progress: to,
        progressAt: now,
        ...(bookingReference ? { bookingReference } : {}),
        ...(cannotReason ? { cannotReason } : {}),
        ...(to === "DONE" || to === "CANNOT" ? NO_PHONE : {}),
      },
    });
    return { type: "partner_progress", ids: { progress: to } };
  });
}
