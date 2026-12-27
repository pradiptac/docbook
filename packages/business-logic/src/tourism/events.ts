import type { Prisma } from "@docbook/database";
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
