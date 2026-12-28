import { randomInt } from "node:crypto";
import type {
  Prisma,
  PrismaClient,
  TourismCase,
  TourismPartnerProgress,
  TourismPartnerRequestStatus,
  TourismPartnerType,
} from "@docbook/database";
import { LOCALES } from "@docbook/i18n";
import { isValidIsoDate } from "../appointments/time";
import { AuthorizationError } from "../authz/permissions";
import { dateOnly, istDateString, istDayRange } from "../engagement/dates";
import {
  canBeTourismCoordinator,
  denyTourismAction,
  lockOpenTourismCase,
  notFound,
  requireTourismAccess,
  requireTourismStaff,
} from "./access";
import { assertTourismOn, TOURISM_PARTNER_TYPES } from "./config";
import { recordTourismEvent, type TourismEventType } from "./events";
import { readTourismText, tourismInvalid } from "./input";
import { noticeTourismPartner, sendTourismNotice } from "./notices";
import {
  ACTIVE_PARTNER_WHERE,
  lockTourismPartner,
  NO_PHONE,
  TOURISM_MAX_OPEN_PARTNER_REQUESTS,
  TOURISM_OPEN_PARTNER_STATUSES,
  TOURISM_PARTNER_DAYS_AFTER,
  TOURISM_PARTNER_MAX_AHEAD_DAYS,
  TOURISM_PARTNER_VISIBLE_DAYS,
  TOURISM_VISIBLE_PARTNER_STATUSES,
} from "./partner-rules";
import {
  TOURISM_PARTNER_TEXT_VERSION,
  TOURISM_PHONE_TEXT_VERSION,
} from "./partner-text";
import { canRequestTourismCare, requestChanged } from "./request-rules";

/* Requests to travel partners: written by staff, sent by the patient, decided
 * by the patient. What the partner does is in partner-desk.ts. */

const day = (d: Date | null) => d?.toISOString().slice(0, 10) ?? null;

/** All that a partner gets about the trip, and what the patient agrees to. */
export type TourismPartnerText = {
  reference: string;
  service: TourismPartnerType;
  city: string | null;
  dateFrom: string | null;
  dateTo: string | null;
  travellers: number | null;
  language: string | null;
  message: string | null;
  accessibilityNeeds: string | null;
};

export type TourismQuoteDto = {
  id: string;
  totalPaise: number;
  currency: string;
  dateFrom: string;
  dateTo: string;
  included: string | null;
  notIncluded: string | null;
  cancellation: string | null;
  validUntil: string;
  createdAt: string;
  /** The last day to choose it has passed. */
  expired: boolean;
};

export type TourismPartnerQuestionDto = {
  id: string;
  question: string;
  answer: string | null;
  askedAt: string;
  answeredAt: string | null;
};

export type TourismPartnerRequestDto = TourismPartnerText & {
  id: string;
  partner: {
    name: string | null;
    about: string | null;
    /** False once it is no longer approved: nothing can be sent or chosen. */
    active: boolean;
  };
  status: TourismPartnerRequestStatus;
  /** The partner can see it now. */
  visible: boolean;
  createdAt: string;
  approvedAt: string | null;
  visibleUntil: string | null;
  questions: TourismPartnerQuestionDto[];
  /** The current quote, also the one chosen or refused. */
  quote: TourismQuoteDto | null;
  progress: TourismPartnerProgress | null;
  progressAt: string | null;
  bookingReference: string | null;
  cannotReason: string | null;
  /** The number the partner can see now. For the patient only. */
  sharedPhone: string | null;
  /** For the patient and staff: is a number shared? */
  phoneShared: boolean;
};

export const TOURISM_PARTNER_REQUEST_INCLUDE = {
  partner: {
    select: {
      businessName: true,
      about: true,
      status: true,
      ownerUserId: true,
      owner: { select: { roles: { select: { role: true } } } },
    },
  },
  questions: { orderBy: [{ askedAt: "asc" }, { id: "asc" }] },
  quotes: {
    where: { endedAt: null },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: 1,
  },
} satisfies Prisma.TourismPartnerRequestInclude;

export type TourismPartnerRequestRow = Prisma.TourismPartnerRequestGetPayload<{
  include: typeof TOURISM_PARTNER_REQUEST_INCLUDE;
}>;

export function toQuoteDto(
  q: TourismPartnerRequestRow["quotes"][number],
  now: Date,
): TourismQuoteDto {
  const validUntil = day(q.validUntil)!;
  return {
    id: q.id,
    totalPaise: q.totalPaise,
    currency: q.currency,
    dateFrom: day(q.dateFrom)!,
    dateTo: day(q.dateTo)!,
    included: q.included,
    notIncluded: q.notIncluded,
    cancellation: q.cancellation,
    validUntil,
    createdAt: q.createdAt.toISOString(),
    expired: validUntil < istDateString(now),
  };
}

export function toPartnerQuestionDto(
  q: TourismPartnerRequestRow["questions"][number],
): TourismPartnerQuestionDto {
  return {
    id: q.id,
    question: q.question,
    answer: q.answer,
    askedAt: q.askedAt.toISOString(),
    answeredAt: q.answeredAt?.toISOString() ?? null,
  };
}

export function toPartnerText(
  row: Omit<TourismPartnerRequestRow, "partner" | "questions" | "quotes">,
): TourismPartnerText {
  return {
    reference: row.reference,
    service: row.service,
    city: row.city,
    dateFrom: day(row.dateFrom),
    dateTo: day(row.dateTo),
    travellers: row.travellers,
    language: row.language,
    message: row.message,
    accessibilityNeeds: row.accessibilityNeeds,
  };
}

/** As ACTIVE_PARTNER_WHERE, for a row already read. */
export function isActivePartner(p: TourismPartnerRequestRow["partner"]) {
  const has = (role: string) => p.owner.roles.some((r) => r.role === role);
  return (
    p.status === "APPROVED" && has("TOURISM_PARTNER") && !has("SUPER_ADMIN")
  );
}

function toDto(
  row: TourismPartnerRequestRow,
  viewer: "patient" | "staff" | null,
  now: Date,
): TourismPartnerRequestDto {
  // A quote that was taken back or is over is nobody's to weigh any more.
  const shown = ["QUOTE", "CHOSEN", "NOT_CHOSEN"].includes(row.status);
  const [quote] = row.quotes;
  const active = isActivePartner(row.partner);
  const visible =
    active &&
    (TOURISM_VISIBLE_PARTNER_STATUSES as readonly string[]).includes(
      row.status,
    ) &&
    row.visibleUntil != null &&
    row.visibleUntil > now;
  const phone = visible ? row.sharedPhone : null;
  return {
    id: row.id,
    ...toPartnerText(row),
    partner: {
      name: row.partner.businessName,
      about: row.partner.about,
      active,
    },
    status: row.status,
    visible,
    createdAt: row.createdAt.toISOString(),
    approvedAt: row.approvedAt?.toISOString() ?? null,
    visibleUntil: row.visibleUntil?.toISOString() ?? null,
    questions: row.questions.map(toPartnerQuestionDto),
    quote: shown && quote ? toQuoteDto(quote, now) : null,
    progress: row.progress,
    progressAt: row.progressAt?.toISOString() ?? null,
    bookingReference: row.bookingReference,
    cannotReason: row.cannotReason,
    sharedPhone: viewer === "patient" ? phone : null,
    phoneShared: viewer != null && phone != null,
  };
}

/**
 * Every partner request of a case, newest first, for the patient, staff and
 * helpers who may see health details: needs and answers can say something about
 * health. Other helpers see what is planned in the trip plan.
 */
export async function listTourismPartnerRequests(
  db: PrismaClient,
  viewerUserId: string,
  caseId: string,
  now = new Date(),
): Promise<TourismPartnerRequestDto[]> {
  const { access } = await requireTourismAccess(db, viewerUserId, caseId);
  if (!access.seesHealthDetails) return [];
  const rows = await db.tourismPartnerRequest.findMany({
    where: { caseId },
    include: TOURISM_PARTNER_REQUEST_INCLUDE,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: 100,
  });
  return rows.map((r) => toDto(r, access.actor, now));
}

/* ---------------- Staff ---------------- */

/** Nobody who is on the case, as patient, coordinator or helper. */
async function outsiders(
  db: PrismaClient | Prisma.TransactionClient,
  row: TourismCase,
): Promise<Prisma.TourismPartnerWhereInput> {
  const helpers = await db.tourismCaseMember.findMany({
    where: { caseId: row.id, state: "ACCEPTED" },
    select: { userId: true },
  });
  return {
    ownerUserId: {
      notIn: [
        row.patientUserId,
        ...(row.coordinatorUserId ? [row.coordinatorUserId] : []),
        ...helpers.map((m) => m.userId),
      ],
    },
  };
}

export type TourismPartnerHit = {
  id: string;
  type: TourismPartnerType;
  name: string;
  about: string | null;
  cities: string[];
  languages: string[];
};

/** Approved partners by type, city and language. */
export async function searchTourismPartners(
  db: PrismaClient,
  staffUserId: string,
  caseId: string,
  filter: {
    type: TourismPartnerType;
    city?: string | null;
    language?: string | null;
  },
): Promise<{ partners: TourismPartnerHit[]; cities: string[] }> {
  const { row } = await requireTourismStaff(db, staffUserId, caseId);
  if (!TOURISM_PARTNER_TYPES.includes(filter.type)) {
    tourismInvalid("Choose a kind of partner.");
  }
  const who = {
    AND: [ACTIVE_PARTNER_WHERE, await outsiders(db, row)],
    type: filter.type,
  } satisfies Prisma.TourismPartnerWhereInput;
  const [rows, all] = await Promise.all([
    db.tourismPartner.findMany({
      where: {
        ...who,
        ...(filter.city ? { cities: { has: filter.city } } : {}),
        ...(filter.language ? { languages: { has: filter.language } } : {}),
      },
      orderBy: [{ businessName: "asc" }, { id: "asc" }],
      take: 30,
    }),
    // For the city choice: where there is one of this kind at all.
    db.tourismPartner.findMany({ where: who, select: { cities: true } }),
  ]);
  return {
    partners: rows.map((p) => ({
      id: p.id,
      type: p.type,
      name: p.businessName ?? "",
      about: p.about,
      cities: p.cities,
      languages: p.languages,
    })),
    cities: [...new Set(all.flatMap((p) => p.cities))].sort((a, b) =>
      a.localeCompare(b, "en"),
    ),
  };
}

export type TourismPartnerRequestInput = {
  partnerId: string;
  /** One of the partner's cities. */
  city: string;
  /** YYYY-MM-DD. */
  dateFrom: string;
  dateTo: string;
  travellers: number;
  language?: string | null;
  /** Goes to the partner word for word, once the patient agrees. */
  message?: string | null;
  /** Made by the form: sending the same form twice makes one request. */
  idempotencyKey: string;
};

const REFERENCE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

function newReference(): string {
  let out = "TP-";
  for (let i = 0; i < 10; i++) {
    out += REFERENCE_ALPHABET[randomInt(REFERENCE_ALPHABET.length)];
  }
  return out;
}

const plain = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
    .trim();

/**
 * Stops a message that names the patient, a helper, the treatment, a provider of
 * this case, or a contact. A last net only: other words can still say something
 * about health, which is why the form warns and the patient reads it first.
 */
async function assertNothingPrivate(
  db: Prisma.TransactionClient,
  row: TourismCase,
  message: string,
): Promise<void> {
  const provider = {
    doctorProfile: {
      select: { displayName: true, user: { select: { name: true } } },
    },
    clinic: { select: { name: true } },
  } as const;
  const [people, asked, links] = await Promise.all([
    db.user.findMany({
      where: {
        OR: [
          { id: row.patientUserId },
          {
            tourismMemberships: { some: { caseId: row.id, state: "ACCEPTED" } },
          },
        ],
      },
      select: { name: true },
    }),
    db.tourismProviderRequest.findMany({
      where: { caseId: row.id },
      select: provider,
    }),
    db.tourismBookingLink.findMany({
      where: { caseId: row.id },
      select: {
        appointment: {
          select: {
            doctor: provider.doctorProfile,
            clinicBranch: { select: { clinic: provider.clinic } },
          },
        },
        labBooking: { select: { clinic: provider.clinic } },
      },
    }),
  ]);
  const doctor = (
    d:
      { displayName: string | null; user: { name: string } } | null | undefined,
  ) => [d?.displayName, d?.user.name];
  const names = [
    row.reference,
    row.treatmentInterest,
    row.contactEmail,
    ...people.map((p) => p.name),
    ...asked.flatMap((a) => [a.clinic?.name, ...doctor(a.doctorProfile)]),
    ...links.flatMap((l) => [
      l.appointment?.clinicBranch?.clinic.name,
      l.labBooking?.clinic.name,
      ...doctor(l.appointment?.doctor),
    ]),
  ];
  const text = ` ${plain(message)} `;
  const named = names.some((n) => {
    // "Dr Asha Rao" also as "Asha Rao".
    const word = plain(n ?? "").replace(/^(dr|mr|mrs|ms) /, "");
    return word.length >= 4 && text.includes(` ${word} `);
  });
  const phone = row.contactPhone?.replace(/\D/g, "").slice(-8);
  if (named || (phone && message.replace(/\D/g, "").includes(phone))) {
    throw new AuthorizationError(
      "PRIVATE_DETAILS",
      "The message names the patient, a contact, the treatment or a provider. Take that out: the partner must not learn it.",
      400,
    );
  }
}

/**
 * Staff write a request. It goes nowhere: the patient reads it first and sends
 * it, or not. The words cannot be changed afterwards, only taken back.
 */
export async function createTourismPartnerRequest(
  db: PrismaClient,
  staffUserId: string,
  caseId: string,
  input: TourismPartnerRequestInput,
  now = new Date(),
): Promise<{ id: string }> {
  const { row } = await requireTourismStaff(db, staffUserId, caseId);
  const message = readTourismText(input.message, "the message", 1000);
  const { dateFrom, dateTo, travellers } = input;
  if (
    !isValidIsoDate(dateFrom) ||
    !isValidIsoDate(dateTo) ||
    dateFrom < istDateString(now) ||
    dateTo < dateFrom ||
    dateTo > istDateString(now, TOURISM_PARTNER_MAX_AHEAD_DAYS)
  ) {
    tourismInvalid("Check the dates.");
  }
  if (!Number.isInteger(travellers) || travellers < 1 || travellers > 20) {
    tourismInvalid("Choose 1 to 20 travellers.");
  }
  const language = input.language || null;
  if (language && !(LOCALES as readonly string[]).includes(language)) {
    tourismInvalid("Choose a language from the list.");
  }
  if (!input.idempotencyKey || input.idempotencyKey.length > 100) {
    tourismInvalid("Refresh the page and try again.");
  }

  const made = await db.$transaction(async (tx) => {
    await lockOpenTourismCase(tx, caseId);
    const before = await tx.tourismPartnerRequest.findUnique({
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
        'Set the case to "Finding doctors" before you write to partners.',
        409,
      );
    }
    await lockTourismPartner(tx, input.partnerId);
    const partner = await tx.tourismPartner.findFirst({
      where: {
        AND: [
          { id: input.partnerId },
          ACTIVE_PARTNER_WHERE,
          await outsiders(tx, saved),
        ],
      },
    });
    if (!partner) tourismInvalid("Choose an approved partner.");
    if (!partner.cities.includes(input.city)) {
      tourismInvalid("Choose one of the partner's cities.");
    }
    if (message) await assertNothingPrivate(tx, saved, message);
    const open = await tx.tourismPartnerRequest.findMany({
      where: { caseId, status: { in: [...TOURISM_OPEN_PARTNER_STATUSES] } },
      select: { partnerId: true },
    });
    if (open.some((r) => r.partnerId === partner.id)) {
      throw new AuthorizationError(
        "ALREADY_ASKED",
        "There is already an open request to them. Take it back first.",
        409,
      );
    }
    if (open.length >= TOURISM_MAX_OPEN_PARTNER_REQUESTS) {
      throw new AuthorizationError(
        "LIMIT_REACHED",
        `A case can have ${TOURISM_MAX_OPEN_PARTNER_REQUESTS} open requests. Take one back first.`,
        409,
      );
    }
    const { id } = await tx.tourismPartnerRequest.create({
      data: {
        reference: newReference(),
        caseId,
        partnerId: partner.id,
        service: partner.type,
        createdByUserId: staffUserId,
        idempotencyKey: input.idempotencyKey,
        city: input.city,
        dateFrom: dateOnly(dateFrom),
        dateTo: dateOnly(dateTo),
        travellers,
        language,
        message,
      },
      select: { id: true },
    });
    await recordTourismEvent(tx, {
      caseId,
      actorUserId: staffUserId,
      type: "partner_created",
      data: { requestId: id },
      visibility: "PATIENT",
    });
    return { id, isNew: true };
  });
  if (made.isNew) {
    await sendTourismNotice(db, row.patientUserId, "requestToApprove", row);
  }
  return { id: made.id };
}

/** Missing and not theirs give the same answer, as for a case. */
async function caseOf(db: PrismaClient, requestId: string): Promise<string> {
  await assertTourismOn(db);
  const found = await db.tourismPartnerRequest.findUnique({
    where: { id: requestId },
    select: { caseId: true },
  });
  return found?.caseId ?? notFound();
}

/** Only while the request is in one of these statuses; else it has changed. */
export async function movePartnerRequest(
  tx: Prisma.TransactionClient,
  requestId: string,
  from: readonly TourismPartnerRequestStatus[],
  data: Prisma.TourismPartnerRequestUpdateManyMutationInput,
): Promise<void> {
  const { count } = await tx.tourismPartnerRequest.updateMany({
    where: { id: requestId, status: { in: [...from] } },
    data,
  });
  if (count === 0) requestChanged();
}

/** Tells the partner, but only one who can still open the area. */
async function tellPartner(
  db: PrismaClient,
  requestId: string,
  kind: "request" | "changed",
) {
  const r = await db.tourismPartnerRequest.findFirst({
    where: { id: requestId, partner: { is: ACTIVE_PARTNER_WHERE } },
    select: { partner: { select: { ownerUserId: true } } },
  });
  if (r) await noticeTourismPartner(db, r.partner.ownerUserId, kind);
}

/** Staff take a request back, at any point before the patient has chosen. */
export async function withdrawTourismPartnerRequest(
  db: PrismaClient,
  staffUserId: string,
  requestId: string,
  now = new Date(),
): Promise<{ ok: true }> {
  const caseId = await caseOf(db, requestId);
  await requireTourismStaff(db, staffUserId, caseId);
  await db.$transaction(async (tx) => {
    await lockOpenTourismCase(tx, caseId);
    await movePartnerRequest(tx, requestId, TOURISM_OPEN_PARTNER_STATUSES, {
      status: "WITHDRAWN",
      decidedAt: now,
    });
    await recordTourismEvent(tx, {
      caseId,
      actorUserId: staffUserId,
      type: "partner_withdrawn",
      data: { requestId },
      visibility: "PATIENT",
    });
  });
  return { ok: true };
}

/* ---------------- The patient ---------------- */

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
 * One step by the patient themselves: not staff, not a helper. Everything is
 * read again under the case lock. With `partner`, the partner must be approved
 * now, and stays so until this step is saved.
 */
async function patientStep(
  db: PrismaClient,
  patientUserId: string,
  requestId: string,
  partner: "active" | "any",
  change: (
    tx: Prisma.TransactionClient,
    request: TourismPartnerRequestRow,
    trip: TourismCase,
  ) => Promise<{ type: TourismEventType; ids?: Record<string, string> } | null>,
): Promise<TourismCase> {
  const caseId = await caseOf(db, requestId);
  const { row, access } = await requireTourismAccess(db, patientUserId, caseId);
  if (access.actor !== "patient") denyTourismAction();
  const done = await db.$transaction(async (tx) => {
    await lockOpenTourismCase(tx, caseId);
    const trip = await tx.tourismCase.findUniqueOrThrow({
      where: { id: caseId },
    });
    const { partnerId } = await tx.tourismPartnerRequest.findUniqueOrThrow({
      where: { id: requestId },
      select: { partnerId: true },
    });
    if (partner === "active") await lockTourismPartner(tx, partnerId);
    const request = await tx.tourismPartnerRequest.findUniqueOrThrow({
      where: { id: requestId },
      include: TOURISM_PARTNER_REQUEST_INCLUDE,
    });
    if (partner === "active" && !isActivePartner(request.partner)) {
      throw new AuthorizationError(
        "PROVIDER_UNAVAILABLE",
        "They are not available on DoctorX right now.",
        409,
      );
    }
    const event = await change(tx, request, trip);
    if (!event) return false;
    await recordTourismEvent(tx, {
      caseId,
      actorUserId: patientUserId,
      type: event.type as "partner_approved",
      data: { requestId, ...event.ids },
      visibility: "PATIENT",
    });
    return true;
  });
  if (done) await tellCoordinator(db, row);
  return row;
}

function assertText(
  input: { textVersion: string; textLanguage: string },
  version: string,
) {
  if (input.textVersion !== version) {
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

/** For the approval text: "until ... at the latest", as YYYY-MM-DD (IST). */
export function tourismPartnerLastDay(
  dateTo: string | null,
  now = new Date(),
): string {
  if (!dateTo) return istDateString(now, TOURISM_PARTNER_VISIBLE_DAYS);
  const after = new Date(dateOnly(dateTo));
  after.setUTCDate(after.getUTCDate() + TOURISM_PARTNER_DAYS_AFTER);
  return after.toISOString().slice(0, 10);
}

/**
 * The patient agrees that this partner gets exactly this text, or says no.
 * `needs` are the accessibility needs on the screen, when the patient ticked
 * them for this request; they must still be the ones of the case.
 */
export async function answerTourismPartnerApproval(
  db: PrismaClient,
  patientUserId: string,
  requestId: string,
  input:
    | {
        send: true;
        needs: string | null;
        textVersion: string;
        textLanguage: string;
      }
    | { send: false },
  now = new Date(),
): Promise<{ ok: true }> {
  if (input.send) assertText(input, TOURISM_PARTNER_TEXT_VERSION);
  await patientStep(
    db,
    patientUserId,
    requestId,
    input.send ? "active" : "any",
    async (tx, request, trip) => {
      if (!input.send) {
        await movePartnerRequest(tx, requestId, ["AWAITING_APPROVAL"], {
          status: "REFUSED",
          decidedAt: now,
        });
        return { type: "partner_refused" };
      }
      // A paused case sends nothing new.
      if (trip.status === "PAUSED") requestChanged();
      if (input.needs && input.needs !== trip.accessibilityNeeds) {
        requestChanged();
      }
      // Waited until the trip was over: nothing left to ask for.
      const dateTo = day(request.dateTo);
      if (dateTo && dateTo < istDateString(now)) requestChanged();
      const lastDay = tourismPartnerLastDay(dateTo, now);
      await movePartnerRequest(tx, requestId, ["AWAITING_APPROVAL"], {
        status: "SENT",
        accessibilityNeeds: input.needs || null,
        approvedAt: now,
        approvedTextVersion: input.textVersion,
        approvedLanguage: input.textLanguage,
        visibleUntil: new Date(istDayRange(lastDay).end.getTime() - 1),
      });
      return { type: "partner_approved" };
    },
  );
  if (input.send) await tellPartner(db, requestId, "request");
  return { ok: true };
}

/** The patient takes it back, chosen or not: the partner sees nothing from then on. */
export async function takeBackTourismPartnerRequest(
  db: PrismaClient,
  patientUserId: string,
  requestId: string,
  now = new Date(),
): Promise<{ ok: true }> {
  await patientStep(db, patientUserId, requestId, "any", async (tx) => {
    await movePartnerRequest(tx, requestId, TOURISM_VISIBLE_PARTNER_STATUSES, {
      status: "WITHDRAWN",
      decidedAt: now,
      ...NO_PHONE,
    });
    return { type: "partner_taken_back" };
  });
  await tellPartner(db, requestId, "changed");
  return { ok: true };
}

/** The patient's own words, sent to the partner as they are. */
export async function answerTourismPartnerQuestion(
  db: PrismaClient,
  patientUserId: string,
  requestId: string,
  input: { questionId: string; answer: string },
  now = new Date(),
): Promise<{ ok: true }> {
  const answer = readTourismText(input.answer, "your answer", 1000);
  if (!answer) tourismInvalid("Write your answer first.");
  const { questionId } = input;
  await patientStep(db, patientUserId, requestId, "active", async (tx) => {
    await movePartnerRequest(tx, requestId, ["QUESTION"], { status: "SENT" });
    const { count } = await tx.tourismPartnerQuestion.updateMany({
      where: { id: questionId, requestId, answeredAt: null },
      data: { answer, answeredAt: now },
    });
    if (count === 0) requestChanged();
    return { type: "partner_answered", ids: { questionId } };
  });
  await tellPartner(db, requestId, "changed");
  return { ok: true };
}

/**
 * The patient chooses a quote or says no to it. `quoteId` is the one on the
 * screen, so a price changed a moment ago is not chosen by accident. DoctorX
 * charges nothing: the patient pays the partner.
 */
export async function decideTourismQuote(
  db: PrismaClient,
  patientUserId: string,
  requestId: string,
  input: { answer: "choose" | "decline"; quoteId: string },
  at?: Date,
): Promise<{ ok: true }> {
  const { answer, quoteId } = input;
  await patientStep(
    db,
    patientUserId,
    requestId,
    answer === "choose" ? "active" : "any",
    async (tx, request) => {
      // Read after the lock, so waiting for it does not stretch the last day.
      const now = at ?? new Date();
      const [quote] = request.quotes;
      if (quote?.id !== quoteId) requestChanged();
      if (answer === "choose") {
        if (request.status === "CHOSEN") return null;
        if (
          day(quote.validUntil)! < istDateString(now) ||
          !request.visibleUntil ||
          request.visibleUntil <= now
        ) {
          throw new AuthorizationError(
            "OPTION_EXPIRED",
            "This quote is no longer valid. Ask for a new one.",
            409,
          );
        }
        await movePartnerRequest(tx, requestId, ["QUOTE"], {
          status: "CHOSEN",
          decidedAt: now,
        });
        return { type: "partner_quote_chosen", ids: { quoteId } };
      }
      await movePartnerRequest(tx, requestId, ["QUOTE"], {
        status: "NOT_CHOSEN",
        decidedAt: now,
      });
      return { type: "partner_quote_refused", ids: { quoteId } };
    },
  );
  await tellPartner(db, requestId, "changed");
  return { ok: true };
}

/**
 * Give the chosen partner the patient's number, or take it back. `phone` is the
 * number on the screen; it must still be the one of the case. It also goes when
 * the work is done, the request or case ends, or the partner is suspended.
 */
export async function shareTourismPhone(
  db: PrismaClient,
  patientUserId: string,
  requestId: string,
  input:
    | { share: true; phone: string; textVersion: string; textLanguage: string }
    | { share: false },
  now = new Date(),
): Promise<{ ok: true }> {
  if (input.share) assertText(input, TOURISM_PHONE_TEXT_VERSION);
  await patientStep(
    db,
    patientUserId,
    requestId,
    input.share ? "active" : "any",
    async (tx, request, trip) => {
      if (!input.share) {
        if (!request.sharedPhone) return null;
        await tx.tourismPartnerRequest.update({
          where: { id: requestId },
          data: NO_PHONE,
        });
        return { type: "partner_phone_stopped" };
      }
      if (
        request.status !== "CHOSEN" ||
        request.progress === "DONE" ||
        request.progress === "CANNOT" ||
        !request.visibleUntil ||
        request.visibleUntil <= now ||
        !trip.contactPhone ||
        trip.contactPhone !== input.phone
      ) {
        requestChanged();
      }
      if (request.sharedPhone === input.phone) return null;
      await tx.tourismPartnerRequest.update({
        where: { id: requestId },
        data: {
          sharedPhone: trip.contactPhone,
          phoneSharedAt: now,
          phoneTextVersion: input.textVersion,
          phoneTextLanguage: input.textLanguage,
        },
      });
      return { type: "partner_phone_shared" };
    },
  );
  if (input.share) await tellPartner(db, requestId, "changed");
  return { ok: true };
}
