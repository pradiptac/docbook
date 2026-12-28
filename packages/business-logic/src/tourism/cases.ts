import { randomInt } from "node:crypto";
import type { Prisma, PrismaClient, TourismCase } from "@docbook/database";
import { isValidIsoDate } from "../appointments/time";
import { AuthorizationError } from "../authz/permissions";
import { dateOnly, istDateString } from "../engagement/dates";
import { lockKey } from "../offers/lock";
import {
  canBeTourismCoordinator,
  denyTourismAction,
  isTourismOps,
  lockOpenTourismCase,
  requireTourismAccess,
  TOURISM_COORDINATOR_ROLES,
  type TourismAccess,
  type TourismAccessRole,
} from "./access";
import {
  assertTourismOn,
  getTourismIntake,
  isTourismCityOpen,
  type TourismIntake,
} from "./config";
import {
  auditTourismView,
  recordTourismEvent,
  TOURISM_DOCTOR_NAME,
  tourismDoctorName,
  type TourismEventType,
} from "./events";
import {
  readContactEmail,
  readContactPhone,
  readTourismText,
  tourismInvalid,
} from "./input";
import {
  canMoveTourismCase,
  isTourismCaseOpen,
  isTourismStatus,
  nextTourismStatuses,
  TOURISM_TERMINAL_STATUSES,
  type TourismStatus,
} from "./lifecycle";
import { sendTourismFeeRefund, settleTourismFee } from "./fee";
import { noticeTourismPartner, sendTourismNotice } from "./notices";
import {
  ACTIVE_PARTNER_WHERE,
  closeTourismPartnerRequests,
  visiblePartnerRequestWhere,
} from "./partner-rules";
import { closeTourismRequests } from "./request-rules";

export const TOURISM_MAX_PARTY = 20;
export const TOURISM_MAX_OPEN_CASES = 3;

export type TourismCaseInput = {
  treatmentInterest: string;
  /** One of listTourismCities, or null with `cityUndecided`. */
  destinationCity: string | null;
  /** "Not sure yet": the city is chosen later with the coordinator. */
  cityUndecided?: boolean;
  destinationCountry?: string | null;
  /** YYYY-MM-DD, IST days. */
  travelFrom?: string | null;
  travelTo?: string | null;
  partySize?: number | null;
  preferredLanguage?: string | null;
  homeCountry?: string | null;
  accessibilityNeeds?: string | null;
  summary?: string | null;
  contactPhone?: string | null;
  contactEmail?: string | null;
};

export type TourismEventDto = {
  id: string;
  type: string;
  data: Prisma.JsonValue;
  byPatient: boolean;
  createdAt: string;
  /** On "record_opened", for the patient. */
  doctorName?: string | null;
  /** Staff only. */
  actorUserId?: string | null;
  actorName?: string | null;
  visibility?: "PATIENT" | "STAFF";
};

export type TourismCaseDto = {
  id: string;
  reference: string;
  myRole: TourismAccessRole;
  status: TourismStatus;
  /** What this viewer may pick next. */
  nextStatuses: TourismStatus[];
  pausedFromStatus: TourismStatus | null;
  destinationCity: string | null;
  destinationCountry: string;
  travelFrom: string | null;
  travelTo: string | null;
  partySize: number;
  preferredLanguage: string | null;
  homeCountry: string | null;
  /** The patient and staff only; null for members. */
  contactPhone: string | null;
  contactEmail: string | null;
  coordinatorName: string | null;
  /** From here to closureReason: null for members who may not see health details. */
  accessibilityNeeds: string | null;
  treatmentInterest: string | null;
  summary: string | null;
  /** Written by staff for the patient. */
  nextAction: string | null;
  nextActionDue: string | null;
  closureReason: string | null;
  closedAt: string | null;
  createdAt: string;
  updatedAt: string;
  /** Staff only. */
  patientUserId?: string;
  patientName?: string;
  coordinatorUserId?: string | null;
  /** The coordinator no longer has the role. */
  needsReassignment?: boolean;
  urgent?: boolean;
  /** Ops only: may assign the case. */
  canAssign?: boolean;
};

const day = (d: Date | null) => d?.toISOString().slice(0, 10) ?? null;

/** Names shown on a case, and whether its coordinator still has the role. */
async function loadPeople(db: PrismaClient, row: TourismCase) {
  const people = await db.user.findMany({
    where: {
      id: {
        in: [row.patientUserId, row.coordinatorUserId].filter((v) => v != null),
      },
    },
    select: {
      id: true,
      name: true,
      roles: {
        where: { role: { in: [...TOURISM_COORDINATOR_ROLES] } },
        select: { id: true },
        take: 1,
      },
    },
  });
  const coordinator = people.find((p) => p.id === row.coordinatorUserId);
  return {
    patientName: people.find((p) => p.id === row.patientUserId)?.name ?? "",
    coordinatorName: coordinator?.name ?? null,
    lapsed: coordinator != null && coordinator.roles.length === 0,
  };
}

function toCaseDto(
  row: TourismCase,
  access: TourismAccess,
  people: Awaited<ReturnType<typeof loadPeople>>,
): TourismCaseDto {
  const stage = { status: row.status, pausedFrom: row.pausedFromStatus };
  const health = access.seesHealthDetails;
  const staff = access.actor === "staff";
  return {
    id: row.id,
    reference: row.reference,
    myRole: access.role,
    status: row.status,
    nextStatuses: access.actor ? nextTourismStatuses(stage, access.actor) : [],
    pausedFromStatus: row.pausedFromStatus,
    destinationCity: row.destinationCity,
    destinationCountry: row.destinationCountry,
    travelFrom: day(row.travelFrom),
    travelTo: day(row.travelTo),
    partySize: row.partySize,
    preferredLanguage: row.preferredLanguage,
    homeCountry: row.homeCountry,
    contactPhone: access.actor ? row.contactPhone : null,
    contactEmail: access.actor ? row.contactEmail : null,
    coordinatorName:
      access.actor && (staff || !people.lapsed) ? people.coordinatorName : null,
    accessibilityNeeds: health ? row.accessibilityNeeds : null,
    treatmentInterest: health ? row.treatmentInterest : null,
    summary: health ? row.summary : null,
    nextAction: health ? row.nextAction : null,
    nextActionDue: health ? day(row.nextActionDue) : null,
    closureReason: health ? row.closureReason : null,
    closedAt: row.closedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    ...(staff
      ? {
          patientUserId: row.patientUserId,
          patientName: people.patientName,
          coordinatorUserId: row.coordinatorUserId,
          needsReassignment: people.lapsed,
          urgent: row.urgent,
          canAssign: access.assignsCoordinator,
        }
      : {}),
  };
}

/** No 0/O or 1/I/L. 31^10 values, so it cannot be guessed; the column is unique. */
const REFERENCE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

function newReference(): string {
  let out = "MT-";
  for (let i = 0; i < 10; i++) {
    out += REFERENCE_ALPHABET[randomInt(REFERENCE_ALPHABET.length)];
  }
  return out;
}

function readCountry(value: string | null | undefined, label: string) {
  const v = readTourismText(value, label, 2)?.toUpperCase() ?? null;
  if (v && !/^[A-Z]{2}$/.test(v)) return tourismInvalid(`Choose ${label}.`);
  return v;
}

/** `kept`: the saved day may stay as it is after it has passed. */
function readDay(
  value: string | null | undefined,
  today: string,
  kept: Date | null | undefined,
) {
  if (value == null || value === "") return null;
  if (typeof value !== "string" || !isValidIsoDate(value)) {
    return tourismInvalid("Choose a valid travel date.");
  }
  if (value < today && value !== day(kept ?? null))
    return tourismInvalid("Travel dates cannot be past.");
  return value;
}

function readCaseInput(
  input: TourismCaseInput,
  now: Date,
  saved?: Pick<TourismCase, "travelFrom" | "travelTo">,
) {
  const treatmentInterest = readTourismText(
    input.treatmentInterest,
    "the treatment",
    160,
  );
  if (!treatmentInterest) tourismInvalid("Tell us the treatment you need.");
  const destinationCity =
    input.cityUndecided === true
      ? null
      : readTourismText(input.destinationCity, "the city", 80);
  if (!destinationCity && input.cityUndecided !== true) {
    tourismInvalid("Choose a city.");
  }
  const today = istDateString(now);
  const travelFrom = readDay(input.travelFrom, today, saved?.travelFrom);
  const travelTo = readDay(input.travelTo, today, saved?.travelTo);
  if (travelFrom && travelTo && travelTo < travelFrom) {
    tourismInvalid("The end date must be on or after the start date.");
  }
  const partySize = input.partySize ?? 1;
  if (
    !Number.isInteger(partySize) ||
    partySize < 1 ||
    partySize > TOURISM_MAX_PARTY
  ) {
    tourismInvalid(`Choose 1 to ${TOURISM_MAX_PARTY} travellers.`);
  }
  return {
    treatmentInterest,
    destinationCity,
    destinationCountry:
      readCountry(input.destinationCountry, "the destination country") ?? "IN",
    travelFrom: travelFrom ? dateOnly(travelFrom) : null,
    travelTo: travelTo ? dateOnly(travelTo) : null,
    partySize,
    preferredLanguage: readTourismText(
      input.preferredLanguage,
      "the language",
      40,
    ),
    homeCountry: readCountry(input.homeCountry, "your home country"),
    accessibilityNeeds: readTourismText(
      input.accessibilityNeeds,
      "accessibility needs",
      500,
    ),
    summary: readTourismText(input.summary, "the summary", 2000),
    contactPhone: readContactPhone(input.contactPhone),
    contactEmail: readContactEmail(input.contactEmail),
  };
}

function requireOpenCity(intake: TourismIntake, city: string | null) {
  // "Not sure yet" stays possible: the coordinator then helps to choose.
  if (city && !isTourismCityOpen(intake, city)) {
    throw new AuthorizationError(
      "CITY_NOT_OPEN",
      'We do not take requests for this city yet. Choose another city, or "Not sure yet".',
      409,
    );
  }
}

const countOpenCases = (db: PrismaClient | Prisma.TransactionClient) =>
  db.tourismCase.count({
    where: { status: { notIn: [...TOURISM_TERMINAL_STATUSES] } },
  });

/** For the pages: whether a new request would be refused because of the limit. */
export async function isTourismIntakeFull(db: PrismaClient): Promise<boolean> {
  const { maxOpenCases } = await getTourismIntake(db);
  return maxOpenCases !== null && (await countOpenCases(db)) >= maxOpenCases;
}

/** A patient asks for themselves only, so the case is always the caller's. */
export async function createTourismCase(
  db: PrismaClient,
  patientUserId: string,
  input: TourismCaseInput,
  now = new Date(),
): Promise<TourismCaseDto> {
  await assertTourismOn(db);
  const data = readCaseInput(input, now);
  const intake = await getTourismIntake(db);
  requireOpenCity(intake, data.destinationCity);
  const id = await db.$transaction(async (tx) => {
    // One at a time per patient, so the count below holds.
    await lockKey(tx, `tourism-case:${patientUserId}`);
    const open = await tx.tourismCase.count({
      where: {
        patientUserId,
        status: { notIn: [...TOURISM_TERMINAL_STATUSES] },
      },
    });
    if (open >= TOURISM_MAX_OPEN_CASES) {
      throw new AuthorizationError(
        "LIMIT_REACHED",
        `You already have ${TOURISM_MAX_OPEN_CASES} open trip requests. Cancel one before you start another.`,
        409,
      );
    }
    if (intake.maxOpenCases !== null) {
      // One at a time for everybody, so two last places cannot both be given.
      await lockKey(tx, "tourism-intake");
      if ((await countOpenCases(tx)) >= intake.maxOpenCases) {
        throw new AuthorizationError(
          "INTAKE_FULL",
          "We are helping as many patients as we can right now. Please try again in a few days.",
          409,
        );
      }
    }
    const row = await tx.tourismCase.create({
      data: {
        ...data,
        reference: newReference(),
        patientUserId,
        createdByUserId: patientUserId,
      },
      select: { id: true },
    });
    await recordTourismEvent(tx, {
      caseId: row.id,
      actorUserId: patientUserId,
      type: "created",
      data: {},
      visibility: "PATIENT",
    });
    return row.id;
  });
  return loadCase(db, patientUserId, id);
}

/** The patient changes what they typed, while the case is open. */
export async function updateTourismCase(
  db: PrismaClient,
  patientUserId: string,
  caseId: string,
  input: TourismCaseInput,
  now = new Date(),
): Promise<TourismCaseDto> {
  const { access } = await requireTourismAccess(db, patientUserId, caseId);
  if (access.actor !== "patient") denyTourismAction();
  const intake = await getTourismIntake(db);
  await db.$transaction(async (tx) => {
    await lockOpenTourismCase(tx, caseId);
    const saved = await tx.tourismCase.findUniqueOrThrow({
      where: { id: caseId },
    });
    const data = readCaseInput(input, now, saved);
    if (data.destinationCity !== saved.destinationCity) {
      requireOpenCity(intake, data.destinationCity);
    }
    const keys = Object.keys(data) as (keyof typeof data)[];
    if (keys.every((k) => String(data[k]) === String(saved[k]))) return;
    await tx.tourismCase.update({ where: { id: caseId }, data });
    await recordTourismEvent(tx, {
      caseId,
      actorUserId: patientUserId,
      type: "details_updated",
      data: {},
      visibility: "PATIENT",
    });
  });
  return loadCase(db, patientUserId, caseId);
}

async function loadCase(db: PrismaClient, viewerUserId: string, id: string) {
  const { row, access } = await requireTourismAccess(db, viewerUserId, id);
  return toCaseDto(row, access, await loadPeople(db, row));
}

/** All a companion needs from the timeline: how far the trip is. */
const MEMBER_EVENTS: TourismEventType[] = ["created", "status_changed"];

export async function getTourismCase(
  db: PrismaClient,
  viewerUserId: string,
  caseId: string,
  now = new Date(),
): Promise<TourismCaseDto & { events: TourismEventDto[] }> {
  const { row, access } = await requireTourismAccess(db, viewerUserId, caseId);
  const [events, people] = await Promise.all([
    db.tourismCaseEvent.findMany({
      where: {
        caseId,
        ...(access.seesStaffEvents ? {} : { visibility: "PATIENT" as const }),
        ...(access.actor ? {} : { type: { in: MEMBER_EVENTS } }),
        // Which record was opened, and when, is between the patient and the doctor.
        ...(access.actor === "staff" ? { type: { not: "record_opened" } } : {}),
      },
      include: { actor: { select: TOURISM_DOCTOR_NAME } },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    }),
    loadPeople(db, row),
    access.actor === "staff" && auditTourismView(db, caseId, viewerUserId, now),
  ]);
  return {
    ...toCaseDto(row, access, people),
    events: events.map((e) => ({
      id: e.id,
      type: e.type,
      data: e.data,
      byPatient: e.actorUserId === row.patientUserId,
      createdAt: e.createdAt.toISOString(),
      ...(e.type === "record_opened"
        ? { doctorName: tourismDoctorName(e.actor) }
        : {}),
      ...(access.seesStaffEvents
        ? {
            actorUserId: e.actorUserId,
            actorName: e.actor?.name ?? null,
            visibility: e.visibility,
          }
        : {}),
    })),
  };
}

export type TourismCaseListItem = {
  id: string;
  reference: string;
  status: TourismStatus;
  destinationCity: string | null;
  travelFrom: string | null;
  travelTo: string | null;
  createdAt: string;
  updatedAt: string;
};

const LIST_SELECT = {
  id: true,
  reference: true,
  status: true,
  destinationCity: true,
  travelFrom: true,
  travelTo: true,
  createdAt: true,
  updatedAt: true,
} as const;

function toListItem(
  row: Prisma.TourismCaseGetPayload<{ select: typeof LIST_SELECT }>,
): TourismCaseListItem {
  return {
    id: row.id,
    reference: row.reference,
    status: row.status,
    destinationCity: row.destinationCity,
    travelFrom: day(row.travelFrom),
    travelTo: day(row.travelTo),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export type TourismMyCase = TourismCaseListItem & {
  myRole: "PATIENT" | "MEMBER";
  /** Own cases only. */
  treatmentInterest: string | null;
  nextAction: string | null;
  nextActionDue: string | null;
};

/** The user's own cases and the ones they accepted to help with. */
export async function listMyTourismCases(
  db: PrismaClient,
  userId: string,
): Promise<TourismMyCase[]> {
  await assertTourismOn(db);
  const rows = await db.tourismCase.findMany({
    where: {
      OR: [
        { patientUserId: userId },
        { members: { some: { userId, state: "ACCEPTED" } } },
      ],
    },
    select: {
      ...LIST_SELECT,
      patientUserId: true,
      treatmentInterest: true,
      nextAction: true,
      nextActionDue: true,
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: 100,
  });
  return rows.map((r) => {
    const own = r.patientUserId === userId;
    return {
      ...toListItem(r),
      myRole: own ? "PATIENT" : "MEMBER",
      treatmentInterest: own ? r.treatmentInterest : null,
      nextAction: own ? r.nextAction : null,
      nextActionDue: own ? day(r.nextActionDue) : null,
    };
  });
}

export const TOURISM_QUEUE_VIEWS = [
  "unassigned",
  "mine",
  "urgent",
  "overdue",
  "open",
  "closed",
] as const;
export type TourismQueueView = (typeof TOURISM_QUEUE_VIEWS)[number];

const OPEN = { status: { notIn: [...TOURISM_TERMINAL_STATUSES] } };
/** Nobody has the case, or the person who has it lost the role. */
const NEEDS_COORDINATOR: Prisma.TourismCaseWhereInput = {
  OR: [
    { coordinatorUserId: null },
    {
      coordinator: {
        is: {
          roles: { none: { role: { in: [...TOURISM_COORDINATOR_ROLES] } } },
        },
      },
    },
  ],
};

function viewWhere(
  view: TourismQueueView,
  staffUserId: string,
  now: Date,
): Prisma.TourismCaseWhereInput {
  switch (view) {
    case "unassigned":
      return { AND: [OPEN, NEEDS_COORDINATOR] };
    case "mine":
      return { ...OPEN, coordinatorUserId: staffUserId };
    case "urgent":
      return { ...OPEN, urgent: true };
    case "overdue":
      return { ...OPEN, nextActionDue: { lt: dateOnly(istDateString(now)) } };
    case "open":
      return OPEN;
    case "closed":
      return { status: { in: [...TOURISM_TERMINAL_STATUSES] } };
  }
}

/** The cases this person may work on: all for ops, else their own. Never one
 * where they are the patient. */
async function staffScope(db: PrismaClient, staffUserId: string) {
  await assertTourismOn(db);
  const ops = await isTourismOps(db, staffUserId);
  if (!ops && !(await canBeTourismCoordinator(db, staffUserId))) {
    throw new AuthorizationError("NOT_FOUND", "Not found.", 404);
  }
  const where: Prisma.TourismCaseWhereInput = {
    patientUserId: { not: staffUserId },
    ...(ops ? {} : { coordinatorUserId: staffUserId }),
  };
  return { ops, where };
}

export type TourismQueueItem = TourismCaseListItem & {
  patientName: string;
  coordinatorUserId: string | null;
  coordinatorName: string | null;
  needsReassignment: boolean;
  urgent: boolean;
  nextAction: string | null;
  nextActionDue: string | null;
  overdue: boolean;
};

/** Work list: Super Admins see every case, a coordinator only their own. */
export async function listTourismCasesForStaff(
  db: PrismaClient,
  staffUserId: string,
  options: {
    view?: TourismQueueView;
    status?: TourismStatus;
    coordinator?: "me" | "unassigned";
    /** Part of a reference. */
    search?: string | null;
    cursor?: string | null;
    limit?: number;
  } = {},
  now = new Date(),
): Promise<{ cases: TourismQueueItem[]; nextCursor: string | null }> {
  const scope = await staffScope(db, staffUserId);
  const take = Math.min(
    Math.max(Math.trunc(options.limit ?? 25) || 25, 1),
    100,
  );
  const and: Prisma.TourismCaseWhereInput[] = [scope.where];
  if (options.view) and.push(viewWhere(options.view, staffUserId, now));
  if (options.coordinator === "me") {
    and.push({ coordinatorUserId: staffUserId });
  } else if (options.coordinator === "unassigned") {
    and.push(NEEDS_COORDINATOR);
  }
  if (options.status) and.push({ status: options.status });
  const search = options.search?.trim().slice(0, 20).toUpperCase();
  if (search) and.push({ reference: { contains: search } });
  const rows = await db.tourismCase.findMany({
    where: { AND: and },
    select: {
      ...LIST_SELECT,
      coordinatorUserId: true,
      urgent: true,
      nextAction: true,
      nextActionDue: true,
      patient: { select: { name: true } },
      coordinator: {
        select: {
          name: true,
          roles: {
            where: { role: { in: [...TOURISM_COORDINATOR_ROLES] } },
            select: { id: true },
            take: 1,
          },
        },
      },
    },
    orderBy:
      options.view === "overdue"
        ? [{ nextActionDue: "asc" }, { id: "desc" }]
        : [{ createdAt: "desc" }, { id: "desc" }],
    take: take + 1,
    ...(options.cursor ? { cursor: { id: options.cursor }, skip: 1 } : {}),
  });
  const today = istDateString(now);
  const page = rows.slice(0, take);
  return {
    cases: page.map((r) => {
      const due = day(r.nextActionDue);
      return {
        ...toListItem(r),
        patientName: r.patient.name,
        coordinatorUserId: r.coordinatorUserId,
        coordinatorName: r.coordinator?.name ?? null,
        needsReassignment: r.coordinator?.roles.length === 0,
        urgent: r.urgent,
        nextAction: r.nextAction,
        nextActionDue: due,
        overdue: due != null && due < today && isTourismCaseOpen(r.status),
      };
    }),
    nextCursor: rows.length > take ? page[page.length - 1]!.id : null,
  };
}

/** How many cases each queue tab holds. "unassigned" is for ops only. */
export async function countTourismQueue(
  db: PrismaClient,
  staffUserId: string,
  now = new Date(),
): Promise<{
  ops: boolean;
  counts: Partial<Record<TourismQueueView, number>>;
}> {
  const { ops, where } = await staffScope(db, staffUserId);
  const views = TOURISM_QUEUE_VIEWS.filter((v) => ops || v !== "unassigned");
  const counts = await Promise.all(
    views.map((v) =>
      db.tourismCase.count({
        where: { AND: [where, viewWhere(v, staffUserId, now)] },
      }),
    ),
  );
  return {
    ops,
    counts: Object.fromEntries(views.map((v, i) => [v, counts[i]!])),
  };
}

/** Give the case to a coordinator, or null to take it back. */
export async function assignTourismCoordinator(
  db: PrismaClient,
  actorUserId: string,
  caseId: string,
  coordinatorUserId: string | null,
): Promise<TourismCaseDto> {
  const { row, access } = await requireTourismAccess(db, actorUserId, caseId);
  if (!access.assignsCoordinator) denyTourismAction();
  if (coordinatorUserId === row.coordinatorUserId)
    return loadCase(db, actorUserId, caseId);
  await db.$transaction(async (tx) => {
    if (
      coordinatorUserId &&
      (coordinatorUserId === row.patientUserId ||
        !(await canBeTourismCoordinator(tx, coordinatorUserId)))
    ) {
      tourismInvalid("This person cannot coordinate this case.");
    }
    const { count } = await tx.tourismCase.updateMany({
      where: {
        id: caseId,
        coordinatorUserId: row.coordinatorUserId,
        status: { notIn: [...TOURISM_TERMINAL_STATUSES] },
      },
      data: { coordinatorUserId },
    });
    if (count === 0) changed();
    // After the update, which holds the case lock: no request can slip in.
    if (
      coordinatorUserId &&
      (await tx.tourismPartnerRequest.findFirst({
        where: { caseId, partner: { ownerUserId: coordinatorUserId } },
        select: { id: true },
      }))
    ) {
      tourismInvalid("This person is a travel partner on this case.");
    }
    await recordTourismEvent(tx, {
      caseId,
      actorUserId,
      type: "coordinator_assigned",
      data: { coordinatorUserId },
      visibility: "STAFF",
    });
  });
  if (coordinatorUserId) {
    await Promise.all([
      sendTourismNotice(db, row.patientUserId, "coordinatorForPatient", row),
      // Not when an admin takes the case themselves.
      coordinatorUserId !== actorUserId &&
        sendTourismNotice(db, coordinatorUserId, "coordinatorForStaff", row),
    ]);
  }
  return loadCase(db, actorUserId, caseId);
}

function changed(): never {
  throw new AuthorizationError(
    "INVALID_STATE",
    "This case has changed. Refresh and try again.",
    409,
  );
}

/** Everybody on a case that ended, except who ended it. */
async function tellTourismEnd(
  db: PrismaClient,
  row: TourismCase,
  actorUserId: string,
): Promise<void> {
  const [staff, helpers] = await Promise.all([
    row.coordinatorUserId != null &&
      canBeTourismCoordinator(db, row.coordinatorUserId),
    db.tourismCaseMember.findMany({
      where: { caseId: row.id, state: "ACCEPTED" },
      select: { userId: true },
    }),
  ]);
  const people = [row.patientUserId, ...helpers.map((h) => h.userId)];
  await Promise.all([
    ...people
      .filter((id) => id !== actorUserId)
      .map((id) => sendTourismNotice(db, id, "ended", row)),
    staff &&
      row.coordinatorUserId !== actorUserId &&
      sendTourismNotice(db, row.coordinatorUserId!, "endedForStaff", row),
  ]);
}

/**
 * Move a case. The update only applies while the case is still in the status
 * that was checked, so of two simultaneous changes exactly one wins.
 */
export async function changeTourismCaseStatus(
  db: PrismaClient,
  actorUserId: string,
  caseId: string,
  input: {
    to: TourismStatus;
    closureReason?: string | null;
    /** The refund shown before cancelling. Older apps do not send it. */
    cancelRefundPaise?: number | null;
  },
  now = new Date(),
): Promise<TourismCaseDto> {
  const { row, access } = await requireTourismAccess(db, actorUserId, caseId);
  if (!access.actor) denyTourismAction();
  const { to } = input;
  if (!isTourismStatus(to)) tourismInvalid("Choose a status.");
  const stage = { status: row.status, pausedFrom: row.pausedFromStatus };
  if (!canMoveTourismCase(stage, to, access.actor)) {
    throw new AuthorizationError(
      "INVALID_STATE",
      "This case cannot move to that status.",
      409,
    );
  }
  const ends = !isTourismCaseOpen(to);
  const closureReason = ends
    ? readTourismText(input.closureReason, "the reason", 500)
    : null;
  const { partners, refund } = await db.$transaction(async (tx) => {
    // Read first: afterwards the case is over and none can be seen.
    const asked = ends
      ? await tx.tourismPartner.findMany({
          where: {
            ...ACTIVE_PARTNER_WHERE,
            requests: { some: { caseId, ...visiblePartnerRequestWhere(now) } },
          },
          select: { ownerUserId: true },
        })
      : [];
    const { count } = await tx.tourismCase.updateMany({
      where: {
        id: caseId,
        status: row.status,
        pausedFromStatus: row.pausedFromStatus,
      },
      data: {
        status: to,
        pausedFromStatus: to === "PAUSED" ? row.status : null,
        ...(ends ? { closedAt: now, closureReason } : {}),
      },
    });
    if (count === 0) changed();
    await recordTourismEvent(tx, {
      caseId,
      actorUserId,
      type: "status_changed",
      data: { from: row.status, to },
      visibility: "PATIENT",
    });
    let refund: string | null = null;
    if (to === "CLOSED" || to === "CANCELLED") {
      await closeTourismRequests(tx, caseId, actorUserId, now);
      await closeTourismPartnerRequests(tx, caseId, actorUserId, now);
      refund = await settleTourismFee(
        tx,
        caseId,
        {
          from: stage,
          to,
          byStaff: access.actor === "staff",
          seenPaise: input.cancelRefundPaise,
        },
        now,
      );
    }
    return { partners: asked, refund };
  });
  if (refund) await sendTourismFeeRefund(db, refund, actorUserId);
  if (ends) {
    await tellTourismEnd(db, row, actorUserId);
    await Promise.all(
      partners.map((p) => noticeTourismPartner(db, p.ownerUserId, "changed")),
    );
  } else if (access.actor === "staff") {
    await sendTourismNotice(db, row.patientUserId, "status", row);
  } else if (
    row.coordinatorUserId &&
    (await canBeTourismCoordinator(db, row.coordinatorUserId))
  ) {
    await sendTourismNotice(db, row.coordinatorUserId, "statusForStaff", row);
  }
  return loadCase(db, actorUserId, caseId);
}
