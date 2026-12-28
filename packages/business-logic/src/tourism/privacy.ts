import type { Prisma, PrismaClient } from "@docbook/database";
import {
  revokeGrantInTx,
  TOURISM_CONSENT_INCLUDE,
  toTourismConsentDto,
} from "./consents";
import { getTourismConfig } from "./config";
import {
  recordTourismEvent,
  TOURISM_DOCTOR_NAME,
  tourismDoctorName,
} from "./events";
import { isTourismCaseOpen, type TourismStatus } from "./lifecycle";

/*
 * Data export and erasure for medical tourism, called from privacy/service.ts.
 * Neither looks at the switch: the rights hold while the feature is off.
 */

const day = (d: Date | null) => d?.toISOString().slice(0, 10) ?? null;

/** The patient's own cases, or null when there are none. */
export async function exportTourismData(db: PrismaClient, userId: string) {
  const cases = await db.tourismCase.findMany({
    where: { patientUserId: userId },
    include: {
      // As in listTourismMembers: an unanswered invitation would show that
      // the account exists.
      members: {
        where: { acceptedAt: { not: null } },
        include: { user: { select: { name: true } } },
        orderBy: { createdAt: "asc" },
      },
      consents: {
        include: TOURISM_CONSENT_INCLUDE,
        orderBy: { grantedAt: "asc" },
      },
      events: {
        where: { visibility: "PATIENT" },
        include: { actor: { select: TOURISM_DOCTOR_NAME } },
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      },
      // Not on any patient screen, but they are personal data about the
      // patient, so a data copy has them. Without who wrote them.
      notes: {
        where: { body: { not: null } },
        orderBy: { createdAt: "asc" },
      },
      inviteLinks: { orderBy: { createdAt: "asc" } },
    },
    orderBy: { createdAt: "asc" },
  });
  if (!cases.length) return null;
  const { enabled } = await getTourismConfig(db);
  return {
    cases: cases.map((c) => ({
      reference: c.reference,
      status: c.status,
      treatmentInterest: c.treatmentInterest,
      destinationCity: c.destinationCity,
      destinationCountry: c.destinationCountry,
      travelFrom: day(c.travelFrom),
      travelTo: day(c.travelTo),
      partySize: c.partySize,
      preferredLanguage: c.preferredLanguage,
      homeCountry: c.homeCountry,
      accessibilityNeeds: c.accessibilityNeeds,
      summary: c.summary,
      contactPhone: c.contactPhone,
      contactEmail: c.contactEmail,
      nextStep: c.nextAction,
      nextStepDue: day(c.nextActionDue),
      markedUrgent: c.urgent,
      closureReason: c.closureReason,
      closedAt: c.closedAt?.toISOString() ?? null,
      createdAt: c.createdAt.toISOString(),
      members: c.members.map((m) => ({
        name: m.user.name,
        role: m.role,
        state: m.state,
        seesDocuments: m.seesDocuments,
        acceptedAt: m.acceptedAt?.toISOString() ?? null,
        removedAt: m.removedAt?.toISOString() ?? null,
      })),
      consents: c.consents.map((g) => toTourismConsentDto(g, enabled)),
      events: c.events.map((e) => ({
        type: e.type,
        data: e.data,
        byYou: e.actorUserId === userId,
        ...(e.type === "record_opened"
          ? { openedBy: tourismDoctorName(e.actor) }
          : {}),
        createdAt: e.createdAt.toISOString(),
      })),
      inviteLinks: c.inviteLinks.map((l) => ({
        role: l.role,
        createdAt: l.createdAt.toISOString(),
        expiresAt: l.expiresAt.toISOString(),
        usedAt: l.usedAt?.toISOString() ?? null,
        withdrawnAt: l.withdrawnAt?.toISOString() ?? null,
      })),
      staffNotes: c.notes.map((n) => ({
        text: n.body,
        createdAt: n.createdAt.toISOString(),
      })),
    })),
  };
}

/**
 * Part of the erasure transaction. Ends sharing, cancels open cases, blanks
 * what the person wrote, what staff wrote about them and their travel details,
 * stops invitation links and ends memberships. The bare rows, the timeline and
 * the audit log stay.
 */
export async function eraseTourismData(
  tx: Prisma.TransactionClient,
  userId: string,
  actorUserId: string,
  now = new Date(),
): Promise<void> {
  // Row locks: a consent or invitation being added right now either finishes
  // first (and is undone below) or finds the case cancelled.
  const cases = await tx.$queryRaw<{ id: string; status: TourismStatus }[]>`
    SELECT "id", "status"::text AS "status" FROM "tourism_case"
    WHERE "patientUserId" = ${userId} ORDER BY "id" FOR UPDATE`;

  const grants = await tx.tourismConsentGrant.findMany({
    where: { patientUserId: userId, revokedAt: null, expiresAt: { gt: now } },
    select: { id: true, caseId: true },
  });
  for (const g of grants) await revokeGrantInTx(tx, g, actorUserId, now);

  for (const c of cases) {
    const open = isTourismCaseOpen(c.status);
    await tx.tourismCase.update({
      where: { id: c.id },
      data: {
        ...(open
          ? { status: "CANCELLED", pausedFromStatus: null, closedAt: now }
          : {}),
        treatmentInterest: null,
        destinationCity: null,
        travelFrom: null,
        travelTo: null,
        partySize: 1,
        preferredLanguage: null,
        homeCountry: null,
        accessibilityNeeds: null,
        summary: null,
        closureReason: null,
        contactPhone: null,
        contactEmail: null,
        nextAction: null,
        nextActionDue: null,
        urgent: false,
      },
    });
    await tx.tourismCaseNote.updateMany({
      where: { caseId: c.id },
      data: { body: null },
    });
    await tx.tourismInviteLink.updateMany({
      where: { caseId: c.id, usedAt: null, withdrawnAt: null },
      data: { withdrawnAt: now },
    });
    if (open) {
      await recordTourismEvent(tx, {
        caseId: c.id,
        actorUserId,
        type: "status_changed",
        data: { from: c.status, to: "CANCELLED" },
        visibility: "PATIENT",
      });
    }
    await recordTourismEvent(tx, {
      caseId: c.id,
      actorUserId,
      type: "details_erased",
      data: {},
      visibility: "PATIENT",
    });
  }

  // Their place on other people's cases, and everyone's place on theirs.
  const members = await tx.tourismCaseMember.findMany({
    where: {
      state: { in: ["INVITED", "ACCEPTED"] },
      OR: [{ userId }, { case: { patientUserId: userId } }],
    },
    select: { id: true, caseId: true, role: true, acceptedAt: true },
  });
  for (const m of members) {
    await tx.tourismCaseMember.update({
      where: { id: m.id },
      data: { state: "REMOVED", removedAt: now },
    });
    await recordTourismEvent(tx, {
      caseId: m.caseId,
      actorUserId,
      type: "member_removed",
      data: { memberId: m.id, role: m.role },
      visibility: m.acceptedAt ? "PATIENT" : "STAFF",
    });
  }
}
