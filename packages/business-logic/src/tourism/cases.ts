import { randomInt } from "node:crypto";
import type { Prisma, PrismaClient, TourismCase } from "@docbook/database";
import { isValidIsoDate } from "../appointments/time";
import { AuthorizationError } from "../authz/permissions";
import { dateOnly, istDateString } from "../engagement/dates";
import {
  canBeTourismCoordinator,
  denyTourismAction,
  isTourismOps,
  requireTourismAccess,
  type TourismAccess,
  type TourismAccessRole,
} from "./access";
import { assertTourismOn } from "./config";
import { recordTourismEvent } from "./events";
import { readTourismText, tourismInvalid } from "./input";
import {
  canMoveTourismCase,
  isTourismCaseOpen,
  isTourismStatus,
  nextTourismStatuses,
  TOURISM_TERMINAL_STATUSES,
  type TourismStatus,
} from "./lifecycle";

export const TOURISM_MAX_PARTY = 20;

export type TourismCaseInput = {
  treatmentInterest: string;
  destinationCity: string;
  destinationCountry?: string | null;
  /** YYYY-MM-DD, IST days. */
  travelFrom?: string | null;
  travelTo?: string | null;
  partySize?: number | null;
  preferredLanguage?: string | null;
  homeCountry?: string | null;
  accessibilityNeeds?: string | null;
  summary?: string | null;
};

export type TourismEventDto = {
  id: string;
  type: string;
  data: Prisma.JsonValue;
  byPatient: boolean;
  createdAt: string;
  /** Staff only. */
  actorUserId?: string | null;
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
  accessibilityNeeds: string | null;
  /** Null for members who may not see health details. */
  treatmentInterest: string | null;
  summary: string | null;
  closureReason: string | null;
  closedAt: string | null;
  createdAt: string;
  updatedAt: string;
  /** Staff only. */
  patientUserId?: string;
  coordinatorUserId?: string | null;
};

const day = (d: Date | null) => d?.toISOString().slice(0, 10) ?? null;

function toCaseDto(row: TourismCase, access: TourismAccess): TourismCaseDto {
  const stage = { status: row.status, pausedFrom: row.pausedFromStatus };
  const health = access.seesHealthDetails;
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
    accessibilityNeeds: row.accessibilityNeeds,
    treatmentInterest: health ? row.treatmentInterest : null,
    summary: health ? row.summary : null,
    closureReason: health ? row.closureReason : null,
    closedAt: row.closedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    ...(access.actor === "staff"
      ? {
          patientUserId: row.patientUserId,
          coordinatorUserId: row.coordinatorUserId,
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

function readDay(value: string | null | undefined, today: string) {
  if (value == null || value === "") return null;
  if (typeof value !== "string" || !isValidIsoDate(value)) {
    return tourismInvalid("Choose a valid travel date.");
  }
  if (value < today) return tourismInvalid("Travel dates cannot be past.");
  return value;
}

function readCaseInput(input: TourismCaseInput, now: Date) {
  const treatmentInterest = readTourismText(
    input.treatmentInterest,
    "the treatment",
    160,
  );
  if (!treatmentInterest) tourismInvalid("Tell us the treatment you need.");
  const destinationCity = readTourismText(
    input.destinationCity,
    "the city",
    80,
  );
  if (!destinationCity) tourismInvalid("Choose a city.");
  const today = istDateString(now);
  const travelFrom = readDay(input.travelFrom, today);
  const travelTo = readDay(input.travelTo, today);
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
  };
}

/** T0: a patient asks for themselves only, so the case is always the caller's. */
export async function createTourismCase(
  db: PrismaClient,
  patientUserId: string,
  input: TourismCaseInput,
  now = new Date(),
): Promise<TourismCaseDto> {
  await assertTourismOn(db);
  const data = readCaseInput(input, now);
  const id = await db.$transaction(async (tx) => {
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

async function loadCase(db: PrismaClient, viewerUserId: string, id: string) {
  const { row, access } = await requireTourismAccess(db, viewerUserId, id);
  return toCaseDto(row, access);
}

export async function getTourismCase(
  db: PrismaClient,
  viewerUserId: string,
  caseId: string,
): Promise<TourismCaseDto & { events: TourismEventDto[] }> {
  const { row, access } = await requireTourismAccess(db, viewerUserId, caseId);
  const events = await db.tourismCaseEvent.findMany({
    where: {
      caseId,
      ...(access.seesStaffEvents ? {} : { visibility: "PATIENT" as const }),
    },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
  });
  return {
    ...toCaseDto(row, access),
    events: events.map((e) => ({
      id: e.id,
      type: e.type,
      data: e.data,
      byPatient: e.actorUserId === row.patientUserId,
      createdAt: e.createdAt.toISOString(),
      ...(access.seesStaffEvents
        ? { actorUserId: e.actorUserId, visibility: e.visibility }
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

/** The user's own cases and the ones they accepted to help with. */
export async function listMyTourismCases(
  db: PrismaClient,
  userId: string,
): Promise<(TourismCaseListItem & { myRole: "PATIENT" | "MEMBER" })[]> {
  await assertTourismOn(db);
  const rows = await db.tourismCase.findMany({
    where: {
      OR: [
        { patientUserId: userId },
        { members: { some: { userId, state: "ACCEPTED" } } },
      ],
    },
    select: { ...LIST_SELECT, patientUserId: true },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: 100,
  });
  return rows.map((r) => ({
    ...toListItem(r),
    myRole: r.patientUserId === userId ? "PATIENT" : "MEMBER",
  }));
}

/** Work list: Super Admins see every case, a coordinator only their own. */
export async function listTourismCasesForStaff(
  db: PrismaClient,
  staffUserId: string,
  options: {
    status?: TourismStatus;
    coordinator?: "me" | "unassigned";
    cursor?: string | null;
    limit?: number;
  } = {},
): Promise<{
  cases: (TourismCaseListItem & { coordinatorUserId: string | null })[];
  nextCursor: string | null;
}> {
  await assertTourismOn(db);
  const ops = await isTourismOps(db, staffUserId);
  if (!ops && !(await canBeTourismCoordinator(db, staffUserId))) {
    throw new AuthorizationError("NOT_FOUND", "Not found.", 404);
  }
  const take = Math.min(
    Math.max(Math.trunc(options.limit ?? 25) || 25, 1),
    100,
  );
  const where: Prisma.TourismCaseWhereInput = { AND: [] };
  const and = where.AND as Prisma.TourismCaseWhereInput[];
  if (!ops) and.push({ coordinatorUserId: staffUserId });
  if (options.coordinator === "me") {
    and.push({ coordinatorUserId: staffUserId });
  } else if (options.coordinator === "unassigned") {
    and.push({ coordinatorUserId: null });
  }
  if (options.status) and.push({ status: options.status });
  const rows = await db.tourismCase.findMany({
    where,
    select: { ...LIST_SELECT, coordinatorUserId: true },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: take + 1,
    ...(options.cursor ? { cursor: { id: options.cursor }, skip: 1 } : {}),
  });
  const page = rows.slice(0, take);
  return {
    cases: page.map((r) => ({
      ...toListItem(r),
      coordinatorUserId: r.coordinatorUserId,
    })),
    nextCursor: rows.length > take ? page[page.length - 1]!.id : null,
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
    return toCaseDto(row, access);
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
    await recordTourismEvent(tx, {
      caseId,
      actorUserId,
      type: "coordinator_assigned",
      data: { coordinatorUserId },
      visibility: "STAFF",
    });
  });
  return loadCase(db, actorUserId, caseId);
}

function changed(): never {
  throw new AuthorizationError(
    "INVALID_STATE",
    "This case has changed. Refresh and try again.",
    409,
  );
}

/**
 * Move a case. The update only applies while the case is still in the status
 * that was checked, so of two simultaneous changes exactly one wins.
 */
export async function changeTourismCaseStatus(
  db: PrismaClient,
  actorUserId: string,
  caseId: string,
  input: { to: TourismStatus; closureReason?: string | null },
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
  await db.$transaction(async (tx) => {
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
  });
  return loadCase(db, actorUserId, caseId);
}
