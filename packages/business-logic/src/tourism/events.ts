import type { Prisma, PrismaClient } from "@docbook/database";
import { istDateString } from "../engagement/dates";
import type { TourismStatus } from "./lifecycle";

/**
 * Everything a timeline event may carry: ids and fixed codes. Do not add names,
 * conditions, record titles or anything a person typed.
 */
type MemberEvent = { memberId: string; role: "CAREGIVER" | "COMPANION" };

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
