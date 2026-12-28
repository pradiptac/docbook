import type { Prisma, TourismRequestStatus } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { TOURISM_CLINIC_STAFF } from "./access";
import { recordTourismEvent } from "./events";
import { TOURISM_TERMINAL_STATUSES, type TourismStatus } from "./lifecycle";

/* Rules shared by the desk, the patient and the provider side of a request.
 *
 *   AWAITING_APPROVAL -> SENT | REFUSED                 the patient
 *   SENT -> QUESTION | OPTION | DECLINED                the provider
 *   QUESTION -> SENT                                    the patient answers
 *   QUESTION -> OPTION | DECLINED                       the provider
 *   OPTION -> OPTION (changed) | SENT (withdrawn) | DECLINED   the provider
 *   OPTION <-> CHOSEN, OPTION -> NOT_CHOSEN             the patient
 *   any open one -> WITHDRAWN                           staff or the patient
 *   any open one -> CLOSED                              the case ends
 *
 * Every move takes the case row lock first and then reads the request again, so
 * of two moves at once the second sees the first. */

export type TourismProviderKind = "DOCTOR" | "CLINIC" | "LAB";

/** Cases where a coordinator looks for care, so may write to providers. */
export const TOURISM_REQUEST_CASE_STATUSES = [
  "PROVIDER_MATCHING",
  "OPTIONS_READY",
  "CONFIRMED",
  "IN_PROGRESS",
] as const satisfies readonly TourismStatus[];

export function canRequestTourismCare(status: TourismStatus): boolean {
  return (TOURISM_REQUEST_CASE_STATUSES as readonly TourismStatus[]).includes(
    status,
  );
}

/** Open requests on one case at the same time. */
export const TOURISM_MAX_OPEN_REQUESTS = 8;
/** How long after the patient agreed the provider can see a request. */
export const TOURISM_REQUEST_VISIBLE_DAYS = 90;
/** Furthest day an estimate can stay open for choosing. */
export const TOURISM_OPTION_MAX_DAYS = 180;
export const TOURISM_MAX_QUESTIONS = 5;
/** Highest price in paise: 2 crore rupees, which fits the column. */
export const TOURISM_MAX_PRICE_PAISE = 2_000_000_000;

/** Still waiting for somebody. */
export const TOURISM_OPEN_REQUEST_STATUSES = [
  "AWAITING_APPROVAL",
  "SENT",
  "QUESTION",
  "OPTION",
] as const satisfies readonly TourismRequestStatus[];

/** What a provider can see: agreed to, and not over. */
export const TOURISM_VISIBLE_REQUEST_STATUSES = [
  "SENT",
  "QUESTION",
  "OPTION",
  "CHOSEN",
] as const satisfies readonly TourismRequestStatus[];

export function openRequestWhere(
  now: Date,
): Prisma.TourismProviderRequestWhereInput {
  return {
    status: { in: [...TOURISM_OPEN_REQUEST_STATUSES] },
    OR: [{ visibleUntil: null }, { visibleUntil: { gt: now } }],
  };
}

/** Agreed to by the patient, not over, on an open case. */
export function visibleRequestWhere(
  now: Date,
): Prisma.TourismProviderRequestWhereInput {
  return {
    status: { in: [...TOURISM_VISIBLE_REQUEST_STATUSES] },
    approvedAt: { not: null },
    visibleUntil: { gt: now },
    case: { status: { notIn: [...TOURISM_TERMINAL_STATUSES] } },
  };
}

/** Verified now; a lab must also still be a partner lab. */
export const ACTIVE_PROVIDER_WHERE = {
  OR: [
    {
      kind: "DOCTOR",
      doctorProfile: { is: { verificationStatus: "APPROVED" } },
    },
    { kind: "CLINIC", clinic: { is: { verificationStatus: "APPROVED" } } },
    {
      kind: "LAB",
      clinic: { is: { verificationStatus: "APPROVED", isLab: true } },
    },
  ],
} satisfies Prisma.TourismProviderRequestWhereInput;

/**
 * The requests this person may see and answer: the one door on the provider
 * side. Everything is read now, so a withdrawal, a suspension, an ended
 * membership or a closed case counts at once. People who are on the case
 * themselves are kept out, as they may see what other providers answered.
 */
export function providerRequestWhere(
  viewerUserId: string,
  now: Date,
): Prisma.TourismProviderRequestWhereInput {
  const works = {
    memberships: { some: { userId: viewerUserId, ...TOURISM_CLINIC_STAFF } },
  };
  return {
    AND: [
      visibleRequestWhere(now),
      ACTIVE_PROVIDER_WHERE,
      {
        OR: [
          { doctorProfile: { is: { userId: viewerUserId } } },
          { clinic: { is: works } },
        ],
      },
      {
        case: {
          patientUserId: { not: viewerUserId },
          OR: [
            { coordinatorUserId: null },
            { coordinatorUserId: { not: viewerUserId } },
          ],
          members: { none: { userId: viewerUserId, state: "ACCEPTED" } },
        },
      },
    ],
  };
}

export function requestChanged(): never {
  throw new AuthorizationError(
    "INVALID_STATE",
    "This request has changed. Refresh and try again.",
    409,
  );
}

/** When a case ends, by a person or by erasure. The bookings stay as they are. */
export async function closeTourismRequests(
  tx: Prisma.TransactionClient,
  caseId: string,
  actorUserId: string,
  now: Date,
): Promise<void> {
  const { count } = await tx.tourismProviderRequest.updateMany({
    where: { caseId, status: { in: [...TOURISM_OPEN_REQUEST_STATUSES] } },
    data: { status: "CLOSED", decidedAt: now },
  });
  if (count === 0) return;
  await recordTourismEvent(tx, {
    caseId,
    actorUserId,
    type: "requests_closed",
    data: { count },
    visibility: "STAFF",
  });
}
