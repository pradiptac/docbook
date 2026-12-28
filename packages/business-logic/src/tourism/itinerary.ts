import type {
  Prisma,
  PrismaClient,
  TourismItineraryStatus,
  TourismItineraryType,
  TourismPartnerProgress,
  TourismPartnerType,
} from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import {
  denyTourismAction,
  lockOpenTourismCase,
  notFound,
  requireTourismAccess,
} from "./access";
import { assertTourismOn } from "./config";
import { readBookings, type TourismBookingDto } from "./bookings";
import { recordTourismEvent, type TourismEventType } from "./events";
import { readTourismText, tourismInvalid } from "./input";
import { isTourismCaseOpen } from "./lifecycle";
import { requestChanged } from "./request-rules";
import { isTourismZone, momentsOf, wallTime } from "./zones";

/* The trip plan of a case. The patient and staff write it, helpers read it,
 * partners never see it. Moments are kept in UTC with the zone of the place. */

export const TOURISM_ITINERARY_MAX = 80;
export const TOURISM_ITINERARY_TYPES = [
  "TRAVEL",
  "STAY",
  "TRANSPORT",
  "APPOINTMENT",
  "HELPER",
  "OTHER",
] as const satisfies readonly TourismItineraryType[];
export const TOURISM_ITINERARY_STATUSES = [
  "PLANNED",
  "CONFIRMED",
  "DONE",
  "CANCELLED",
] as const satisfies readonly TourismItineraryStatus[];

/** Real bookings are at clinics and labs in India. */
const BOOKING_ZONE = "Asia/Kolkata";

export type TourismPlanMoment = {
  /** UTC. */
  at: string;
  zone: string;
  /** YYYY-MM-DDTHH:mm on the clocks there. */
  local: string;
  /** Set when the clocks show this time twice that day: which of the two. */
  twice: "first" | "second" | null;
};

export type TourismPlanEntry = {
  /** "item" can be edited; "booking" is a real DoctorX booking, read live. */
  source: "item" | "booking";
  id: string;
  type: TourismItineraryType;
  /** Null: show it as "Appointment" only. */
  title: string | null;
  place: string | null;
  note: string | null;
  start: TourismPlanMoment;
  end: TourismPlanMoment | null;
  /** Items only. */
  status: TourismItineraryStatus | null;
  version: number | null;
  /** The partner service it belongs to, as it stands now. */
  service: {
    requestId: string;
    type: TourismPartnerType;
    name: string | null;
    /** False once the choice no longer stands. */
    active: boolean;
    progress: TourismPartnerProgress | null;
  } | null;
  /** Bookings only, for people who may see health details. */
  booking: Pick<TourismBookingDto, "kind" | "status"> | null;
  /** Another entry is at the same time. */
  overlaps: boolean;
};

export type TourismPlanDto = { canEdit: boolean; entries: TourismPlanEntry[] };

function moment(at: Date, zone: string): TourismPlanMoment {
  const local = wallTime(at, zone);
  const both = momentsOf(local, zone);
  return {
    at: at.toISOString(),
    zone,
    local,
    twice:
      both.length < 2
        ? null
        : both[0]!.getTime() === at.getTime()
          ? "first"
          : "second",
  };
}

const OVER = new Set([
  "CANCELLED",
  "EXPIRED",
  "NO_SHOW",
  "DONE",
  "COMPLETED",
  "REFUNDED",
]);

/** A stay lasts through everything else, so it only clashes with another stay. */
function markOverlaps(entries: TourismPlanEntry[]): void {
  const live = entries.filter(
    (e) => !OVER.has(e.status ?? e.booking?.status ?? ""),
  );
  live.forEach((a, i) => {
    for (const b of live.slice(i + 1)) {
      if ((a.type === "STAY") !== (b.type === "STAY")) continue;
      // Entries are in order of start, so b starts at or after a.
      const until = a.end?.at ?? a.start.at;
      if (b.start.at < until || b.start.at === a.start.at) {
        a.overlaps = b.overlaps = true;
      }
    }
  });
}

/**
 * The whole plan in order of time. People without access to health details see
 * appointments, written by hand or real, as a time only, and no notes.
 */
export async function getTourismPlan(
  db: PrismaClient,
  viewerUserId: string,
  caseId: string,
): Promise<TourismPlanDto> {
  const { row, access } = await requireTourismAccess(db, viewerUserId, caseId);
  const health = access.seesHealthDetails;
  const [items, bookings] = await Promise.all([
    db.tourismItineraryItem.findMany({
      where: { caseId },
      include: {
        partnerRequest: {
          select: {
            id: true,
            service: true,
            status: true,
            progress: true,
            partner: { select: { businessName: true } },
          },
        },
      },
      orderBy: [{ startsAt: "asc" }, { id: "asc" }],
    }),
    readBookings(db, row),
  ]);
  const entries: TourismPlanEntry[] = items.map((i) => {
    const hidden = !health && i.type === "APPOINTMENT";
    const p = hidden ? null : i.partnerRequest;
    return {
      source: "item",
      id: i.id,
      type: i.type,
      title: hidden ? null : i.title,
      place: hidden ? null : i.place,
      note: health ? i.note : null,
      start: moment(i.startsAt, i.startZone),
      end: i.endsAt && i.endZone ? moment(i.endsAt, i.endZone) : null,
      status: i.status,
      version: access.actor ? i.version : null,
      service: p && {
        requestId: p.id,
        type: p.service,
        name: p.partner.businessName,
        active: p.status === "CHOSEN" && p.progress !== "CANNOT",
        progress: p.progress,
      },
      booking: null,
      overlaps: false,
    };
  });
  bookings.forEach((b, n) => {
    // Without its status, a cancelled one would look real to a helper.
    if (!health && OVER.has(b.status)) return;
    entries.push({
      source: "booking",
      id: health ? b.linkId : `booking-${n + 1}`,
      type: "APPOINTMENT",
      title: health ? b.providerName : null,
      place: health ? b.place : null,
      note: null,
      start: moment(new Date(b.startsAt), BOOKING_ZONE),
      end: moment(new Date(b.endsAt), BOOKING_ZONE),
      status: null,
      version: null,
      service: null,
      booking: health ? { kind: b.kind, status: b.status } : null,
      overlaps: false,
    });
  });
  entries.sort((a, b) => a.start.at.localeCompare(b.start.at));
  markOverlaps(entries);
  return {
    canEdit: access.actor != null && isTourismCaseOpen(row.status),
    entries,
  };
}

export type TourismPlanTime = {
  /** YYYY-MM-DDTHH:mm on the clocks there. */
  local: string;
  zone: string;
  /** Needed when the clocks show this time twice that day. */
  twice?: "first" | "second" | null;
};

export type TourismPlanItemInput = {
  type: TourismItineraryType;
  status: TourismItineraryStatus;
  title: string;
  place?: string | null;
  note?: string | null;
  start: TourismPlanTime;
  end?: TourismPlanTime | null;
  /** A chosen partner request of this case. */
  partnerRequestId?: string | null;
};

function readTime(t: TourismPlanTime): Date {
  if (!isTourismZone(t.zone)) tourismInvalid("Choose the time zone.");
  if (!/^20\d\d-\d\d-\d\dT\d\d:\d\d$/.test(t.local)) {
    tourismInvalid("Enter the date and time.");
  }
  // 31 February would roll over to March without this.
  const asUtc = new Date(`${t.local}:00Z`);
  if (
    Number.isNaN(asUtc.getTime()) ||
    asUtc.toISOString().slice(0, 16) !== t.local
  ) {
    tourismInvalid("Enter the date and time.");
  }
  const [first, second] = momentsOf(t.local, t.zone);
  if (!first) {
    throw new AuthorizationError(
      "TIME_SKIPPED",
      "The clocks go forward there and skip this time. Choose another one.",
      400,
    );
  }
  if (!second) return first;
  if (t.twice === "first") return first;
  if (t.twice === "second") return second;
  throw new AuthorizationError(
    "TIME_TWICE",
    "The clocks go back there and show this time twice. Choose the first or the second.",
    400,
  );
}

function readItem(input: TourismPlanItemInput) {
  if (!TOURISM_ITINERARY_TYPES.includes(input.type)) {
    tourismInvalid("Choose what it is.");
  }
  if (!TOURISM_ITINERARY_STATUSES.includes(input.status)) {
    tourismInvalid("Choose a status.");
  }
  const title = readTourismText(input.title, "the title", 120);
  if (!title) tourismInvalid("Enter a title.");
  const startsAt = readTime(input.start);
  const endsAt = input.end ? readTime(input.end) : null;
  if (endsAt && endsAt < startsAt) {
    throw new AuthorizationError(
      "END_BEFORE_START",
      "The end is before the start.",
      400,
    );
  }
  return {
    type: input.type,
    status: input.status,
    title,
    place: readTourismText(input.place, "the place", 160),
    note: readTourismText(input.note, "the note", 500),
    startsAt,
    startZone: input.start.zone,
    endsAt,
    endZone: input.end?.zone ?? null,
    partnerRequestId: input.partnerRequestId || null,
  };
}

/** The patient or staff. Helpers read the plan only. */
async function requireEditor(db: PrismaClient, userId: string, caseId: string) {
  const { access } = await requireTourismAccess(db, userId, caseId);
  if (!access.actor) denyTourismAction();
}

/** `kept`: a link that was fine when it was made may stay. */
async function assertService(
  tx: Prisma.TransactionClient,
  caseId: string,
  requestId: string | null,
  kept: string | null = null,
) {
  if (!requestId || requestId === kept) return;
  const chosen = await tx.tourismPartnerRequest.findFirst({
    where: { id: requestId, caseId, status: "CHOSEN" },
    select: { id: true },
  });
  if (!chosen) tourismInvalid("Choose one of the partners of this trip.");
}

const record = (
  tx: Prisma.TransactionClient,
  caseId: string,
  actorUserId: string,
  type: TourismEventType & `itinerary_${string}`,
  itemId: string,
) =>
  recordTourismEvent(tx, {
    caseId,
    actorUserId,
    type,
    data: { itemId },
    visibility: "PATIENT",
  });

export async function addTourismPlanItem(
  db: PrismaClient,
  userId: string,
  caseId: string,
  input: TourismPlanItemInput & { idempotencyKey: string },
): Promise<{ id: string }> {
  await requireEditor(db, userId, caseId);
  const data = readItem(input);
  const { idempotencyKey } = input;
  if (!idempotencyKey || idempotencyKey.length > 100) {
    tourismInvalid("Refresh the page and try again.");
  }
  return db.$transaction(async (tx) => {
    await lockOpenTourismCase(tx, caseId);
    const before = await tx.tourismItineraryItem.findUnique({
      where: { caseId_idempotencyKey: { caseId, idempotencyKey } },
      select: { id: true },
    });
    if (before) return before;
    if (
      (await tx.tourismItineraryItem.count({ where: { caseId } })) >=
      TOURISM_ITINERARY_MAX
    ) {
      throw new AuthorizationError(
        "LIMIT_REACHED",
        `A trip plan can have ${TOURISM_ITINERARY_MAX} entries.`,
        409,
      );
    }
    await assertService(tx, caseId, data.partnerRequestId);
    const item = await tx.tourismItineraryItem.create({
      data: { ...data, caseId, idempotencyKey, createdByUserId: userId },
      select: { id: true },
    });
    await record(tx, caseId, userId, "itinerary_added", item.id);
    return item;
  });
}

/** Missing and not theirs give the same answer, as for a case. */
async function caseOf(db: PrismaClient, itemId: string): Promise<string> {
  await assertTourismOn(db);
  const found = await db.tourismItineraryItem.findUnique({
    where: { id: itemId },
    select: { caseId: true },
  });
  return found?.caseId ?? notFound();
}

/** `version` is the one on the screen, so nobody's change is lost unseen. */
export async function updateTourismPlanItem(
  db: PrismaClient,
  userId: string,
  itemId: string,
  input: TourismPlanItemInput & { version: number },
): Promise<{ ok: true }> {
  const caseId = await caseOf(db, itemId);
  await requireEditor(db, userId, caseId);
  const data = readItem(input);
  await db.$transaction(async (tx) => {
    await lockOpenTourismCase(tx, caseId);
    const saved = await tx.tourismItineraryItem.findFirst({
      where: { id: itemId, version: input.version },
      select: { partnerRequestId: true },
    });
    if (!saved) requestChanged();
    await assertService(
      tx,
      caseId,
      data.partnerRequestId,
      saved.partnerRequestId,
    );
    await tx.tourismItineraryItem.update({
      where: { id: itemId },
      data: { ...data, version: { increment: 1 } },
    });
    await record(tx, caseId, userId, "itinerary_changed", itemId);
  });
  return { ok: true };
}

export async function removeTourismPlanItem(
  db: PrismaClient,
  userId: string,
  itemId: string,
  version: number,
): Promise<{ ok: true }> {
  const caseId = await caseOf(db, itemId);
  await requireEditor(db, userId, caseId);
  await db.$transaction(async (tx) => {
    await lockOpenTourismCase(tx, caseId);
    const { count } = await tx.tourismItineraryItem.deleteMany({
      where: { id: itemId, version },
    });
    if (count === 0) requestChanged();
    await record(tx, caseId, userId, "itinerary_removed", itemId);
  });
  return { ok: true };
}
