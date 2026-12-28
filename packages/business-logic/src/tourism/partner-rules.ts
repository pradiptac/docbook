import type { Prisma, TourismPartnerRequestStatus } from "@docbook/database";
import { recordTourismEvent } from "./events";
import { TOURISM_TERMINAL_STATUSES } from "./lifecycle";

/* Rules shared by the desk, the patient and the partner side of a travel
 * partner request.
 *
 *   AWAITING_APPROVAL -> SENT | REFUSED                 the patient
 *   SENT -> QUESTION | QUOTE | DECLINED                 the partner
 *   QUESTION -> SENT                                    the patient answers
 *   QUESTION -> QUOTE | DECLINED                        the partner
 *   QUOTE -> QUOTE (changed) | SENT (taken back) | DECLINED   the partner
 *   QUOTE -> CHOSEN | NOT_CHOSEN                        the patient
 *   CHOSEN: progress null -> CONFIRMED -> IN_PROGRESS -> DONE, or CANNOT
 *   any open or chosen one -> WITHDRAWN                 the patient; staff until chosen
 *   any open one -> CLOSED                              the case ends
 *
 * Every move takes the case row lock, then a share lock on the partner row, and
 * then reads the request again. A suspension takes the partner row for itself. */

/** Open partner requests on one case at the same time. */
export const TOURISM_MAX_OPEN_PARTNER_REQUESTS = 10;
export const TOURISM_PARTNER_MAX_QUESTIONS = 5;
/** How long a partner sees a request that has no travel dates. */
export const TOURISM_PARTNER_VISIBLE_DAYS = 90;
/** How long after the last travel day, so that a chosen partner can finish. */
export const TOURISM_PARTNER_DAYS_AFTER = 14;
/** Furthest travel day of a request, from today. */
export const TOURISM_PARTNER_MAX_AHEAD_DAYS = 330;
export const TOURISM_QUOTE_MAX_DAYS = 180;

export const TOURISM_OPEN_PARTNER_STATUSES = [
  "AWAITING_APPROVAL",
  "SENT",
  "QUESTION",
  "QUOTE",
] as const satisfies readonly TourismPartnerRequestStatus[];

/** What a partner can see: agreed to, and not over. */
export const TOURISM_VISIBLE_PARTNER_STATUSES = [
  "SENT",
  "QUESTION",
  "QUOTE",
  "CHOSEN",
] as const satisfies readonly TourismPartnerRequestStatus[];

/** Agreed to by the patient, not over, on an open case. */
export function visiblePartnerRequestWhere(
  now: Date,
): Prisma.TourismPartnerRequestWhereInput {
  return {
    status: { in: [...TOURISM_VISIBLE_PARTNER_STATUSES] },
    approvedAt: { not: null },
    visibleUntil: { gt: now },
    case: { status: { notIn: [...TOURISM_TERMINAL_STATUSES] } },
  };
}

/**
 * A partner that works now. The approval decides; the role alone opens nothing,
 * and without it the approval opens nothing either. A Super Admin sees every
 * case, so never works as a partner.
 */
export const ACTIVE_PARTNER_WHERE = {
  status: "APPROVED",
  owner: {
    is: {
      AND: [
        { roles: { some: { role: "TOURISM_PARTNER" } } },
        { roles: { none: { role: "SUPER_ADMIN" } } },
      ],
    },
  },
} satisfies Prisma.TourismPartnerWhereInput;

/**
 * The requests this person may see and answer as a travel partner: the one door
 * on that side. Everything is read now. People who are on the case themselves
 * are kept out, as they may see its health details and other quotes.
 */
export function partnerRequestWhere(
  viewerUserId: string,
  now: Date,
): Prisma.TourismPartnerRequestWhereInput {
  return {
    AND: [
      visiblePartnerRequestWhere(now),
      {
        partner: { is: { ...ACTIVE_PARTNER_WHERE, ownerUserId: viewerUserId } },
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

/** The patient's number goes as soon as a request ends for any reason. */
export const NO_PHONE = {
  sharedPhone: null,
  phoneSharedAt: null,
  phoneTextVersion: null,
  phoneTextLanguage: null,
} satisfies Prisma.TourismPartnerRequestUpdateManyMutationInput;

/** When a case ends, by a person or by erasure. Agreements with a partner stay between the two. */
export async function closeTourismPartnerRequests(
  tx: Prisma.TransactionClient,
  caseId: string,
  actorUserId: string,
  now: Date,
): Promise<void> {
  await tx.tourismPartnerRequest.updateMany({
    where: { caseId, sharedPhone: { not: null } },
    data: NO_PHONE,
  });
  const { count } = await tx.tourismPartnerRequest.updateMany({
    where: { caseId, status: { in: [...TOURISM_OPEN_PARTNER_STATUSES] } },
    data: { status: "CLOSED", decidedAt: now },
  });
  if (count === 0) return;
  await recordTourismEvent(tx, {
    caseId,
    actorUserId,
    type: "partner_requests_closed",
    data: { count },
    visibility: "STAFF",
  });
}

/** Share lock: many can answer at once, but not beside a suspension. */
export async function lockTourismPartner(
  tx: Prisma.TransactionClient,
  partnerId: string,
): Promise<void> {
  await tx.$executeRaw`SELECT 1 FROM "tourism_partner" WHERE "id" = ${partnerId} FOR SHARE`;
}
