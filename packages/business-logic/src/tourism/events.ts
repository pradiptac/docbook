import type {
  Prisma,
  PrismaClient,
  TourismPartnerProgress,
} from "@docbook/database";
import { istDateString } from "../engagement/dates";
import type { TourismStatus } from "./lifecycle";

/**
 * Everything a timeline event may carry: ids and fixed codes. Do not add names,
 * conditions, record titles or anything a person typed.
 */
type MemberEvent = { memberId: string; role: "CAREGIVER" | "COMPANION" };
type RequestEvent = { requestId: string };
type OptionEvent = RequestEvent & { optionId: string };
type BookingEvent = { linkId: string; kind: "appointment" | "lab" };
type QuoteEvent = RequestEvent & { quoteId: string };
type ItineraryEvent = { itemId: string };

export type TourismEventData = {
  created: Record<string, never>;
  status_changed: { from: TourismStatus; to: TourismStatus };
  coordinator_assigned: { coordinatorUserId: string | null };
  member_invited: MemberEvent;
  member_accepted: MemberEvent;
  member_declined: MemberEvent;
  member_removed: MemberEvent;
  member_access_changed: MemberEvent & { seesDetails: boolean };
  invite_link_created: { linkId: string };
  invite_link_withdrawn: { linkId: string };
  details_updated: Record<string, never>;
  next_step_updated: Record<string, never>;
  urgent_changed: { urgent: boolean };
  note_added: { noteId: string };
  consent_granted: { grantId: string };
  consent_revoked: { grantId: string };
  record_opened: { grantId: string; recordId: string };
  request_created: RequestEvent & { kind: "DOCTOR" | "CLINIC" | "LAB" };
  request_approved: RequestEvent;
  request_refused: RequestEvent;
  request_withdrawn: RequestEvent;
  request_taken_back: RequestEvent;
  requests_closed: { count: number };
  request_asked: RequestEvent & { questionId: string };
  request_answered: RequestEvent & { questionId: string };
  request_declined: RequestEvent;
  option_sent: OptionEvent;
  option_changed: OptionEvent;
  option_withdrawn: OptionEvent;
  option_chosen: OptionEvent;
  option_refused: OptionEvent;
  option_unchosen: OptionEvent;
  booking_linked: BookingEvent;
  booking_unlinked: BookingEvent;
  partner_created: RequestEvent;
  partner_approved: RequestEvent;
  partner_refused: RequestEvent;
  partner_withdrawn: RequestEvent;
  partner_taken_back: RequestEvent;
  partner_requests_closed: { count: number };
  partner_asked: RequestEvent & { questionId: string };
  partner_answered: RequestEvent & { questionId: string };
  partner_declined: RequestEvent;
  partner_quote_sent: QuoteEvent;
  partner_quote_changed: QuoteEvent;
  partner_quote_withdrawn: QuoteEvent;
  partner_quote_chosen: QuoteEvent;
  partner_quote_refused: QuoteEvent;
  partner_phone_shared: RequestEvent;
  partner_phone_stopped: RequestEvent;
  partner_progress: RequestEvent & { progress: TourismPartnerProgress };
  itinerary_added: ItineraryEvent;
  itinerary_changed: ItineraryEvent;
  itinerary_removed: ItineraryEvent;
  fee_paid: { feeId: string };
  fee_refunded: { feeId: string };
  fee_refund_failed: { feeId: string };
  details_erased: Record<string, never>;
};
export type TourismEventType = keyof TourismEventData;

/**
 * Write one timeline event and its audit row. Always pass the transaction that
 * makes the change, so neither can exist without it.
 */
export async function recordTourismEvent<T extends TourismEventType>(
  tx: Prisma.TransactionClient,
  input: {
    caseId: string;
    actorUserId: string | null;
    type: T;
    data: TourismEventData[T];
    visibility: "PATIENT" | "STAFF";
  },
): Promise<void> {
  await tx.tourismCaseEvent.create({
    data: {
      caseId: input.caseId,
      actorUserId: input.actorUserId,
      type: input.type,
      data: input.data,
      visibility: input.visibility,
    },
  });
  await tx.auditLog.create({
    data: {
      actorId: input.actorUserId,
      action: `tourism_case.${input.type}`,
      entityType: "tourism_case",
      entityId: input.caseId,
      metadata: input.data,
    },
  });
}

/** For events by a doctor: the name patients see on their profile. */
export const TOURISM_DOCTOR_NAME = {
  name: true,
  doctorProfile: { select: { displayName: true } },
} satisfies Prisma.UserSelect;

export function tourismDoctorName(
  actor: { name: string; doctorProfile: { displayName: string | null } | null } | null,
): string | null {
  return actor?.doctorProfile?.displayName?.trim() || actor?.name || null;
}

/**
 * A doctor opened a shared record. Once per doctor, record, consent and IST
 * day: the event id is made of them, so a second one changes nothing.
 */
export async function recordTourismOpening(
  tx: Prisma.TransactionClient,
  input: {
    caseId: string;
    doctorUserId: string;
    grantId: string;
    recordId: string;
  },
  now: Date,
): Promise<void> {
  const { caseId, doctorUserId, grantId, recordId } = input;
  const data: TourismEventData["record_opened"] = { grantId, recordId };
  const { count } = await tx.tourismCaseEvent.createMany({
    data: [
      {
        id: `open:${istDateString(now)}:${grantId}:${recordId}:${doctorUserId}`,
        caseId,
        actorUserId: doctorUserId,
        type: "record_opened" satisfies TourismEventType,
        data,
        visibility: "PATIENT",
        createdAt: now,
      },
    ],
    skipDuplicates: true,
  });
  if (count === 0) return;
  await tx.auditLog.create({
    data: {
      actorId: doctorUserId,
      action: "tourism_case.record_opened",
      entityType: "tourism_case",
      entityId: caseId,
      metadata: data,
    },
  });
}

/**
 * Staff opened the case. Audit log only, and once per person, case and IST
 * day: the row id is made of the three, so a second one is skipped.
 */
export async function auditTourismView(
  db: PrismaClient,
  caseId: string,
  staffUserId: string,
  now = new Date(),
): Promise<void> {
  await db.auditLog.createMany({
    data: [
      {
        id: `tourism_view:${istDateString(now)}:${caseId}:${staffUserId}`,
        actorId: staffUserId,
        action: "tourism_case.viewed",
        entityType: "tourism_case",
        entityId: caseId,
      },
    ],
    skipDuplicates: true,
  });
}
