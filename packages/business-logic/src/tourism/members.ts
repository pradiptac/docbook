import type { Prisma, PrismaClient } from "@docbook/database";
import { toE164IndianMobile } from "@docbook/validation";
import { AuthorizationError } from "../authz/permissions";
import {
  denyTourismAction,
  lockOpenTourismCase,
  requireTourismAccess,
} from "./access";
import { assertTourismOn } from "./config";
import { recordTourismEvent } from "./events";
import { tourismInvalid } from "./input";
import { TOURISM_TERMINAL_STATUSES } from "./lifecycle";
import { sendTourismNotice } from "./notices";

export const TOURISM_MEMBER_ROLES = ["CAREGIVER", "COMPANION"] as const;
export type TourismMemberRoleName = (typeof TOURISM_MEMBER_ROLES)[number];
export const TOURISM_MAX_MEMBERS = 5;

function notFound(): never {
  throw new AuthorizationError("NOT_FOUND", "Invitation not found.", 404);
}

export async function requireTourismPatient(
  db: PrismaClient,
  userId: string,
  caseId: string,
) {
  const found = await requireTourismAccess(db, userId, caseId);
  if (!found.access.managesSharing) denyTourismAction();
  return found.row;
}

/** Call it with the case row locked, or two people could take the last place. */
export async function assertTourismMemberPlace(
  tx: Prisma.TransactionClient,
  caseId: string,
): Promise<void> {
  const active = await tx.tourismCaseMember.count({
    where: { caseId, state: "ACCEPTED" },
  });
  if (active >= TOURISM_MAX_MEMBERS) {
    throw new AuthorizationError(
      "LIMIT_REACHED",
      `A trip can have up to ${TOURISM_MAX_MEMBERS} helpers.`,
      409,
    );
  }
}

function readPhone(raw: string): string {
  return (
    toE164IndianMobile(String(raw ?? "")) ??
    tourismInvalid("Enter a valid mobile number.")
  );
}

/** Numbers proven by OTP only, so nobody can claim someone else's invitation. */
async function findByPhone(db: PrismaClient, phone: string) {
  return db.user.findFirst({
    where: { phone, phoneVerifiedAt: { not: null } },
    select: { id: true },
  });
}

/**
 * Invite an existing DoctorX user. The answer is the same whether or not the
 * number has an account; an invitation shows up for the patient only once it
 * has been accepted.
 */
export async function inviteTourismMember(
  db: PrismaClient,
  patientUserId: string,
  caseId: string,
  input: {
    phone: string;
    role: TourismMemberRoleName;
    seesDocuments?: boolean;
  },
): Promise<{ ok: true }> {
  await requireTourismPatient(db, patientUserId, caseId);
  const phone = readPhone(input.phone);
  const { role } = input;
  if (!TOURISM_MEMBER_ROLES.includes(role)) tourismInvalid("Choose a role.");
  const seesDocuments = input.seesDocuments === true;
  const invitee = await findByPhone(db, phone);
  if (invitee?.id === patientUserId) tourismInvalid("That is your own number.");
  await db.$transaction(async (tx) => {
    // Before looking at the invitee, so a closed case answers the same for all.
    await lockOpenTourismCase(tx, caseId);
    if (!invitee) return;
    const key = { caseId, userId: invitee.id };
    const again = await tx.tourismCaseMember.updateMany({
      where: { ...key, state: { in: ["DECLINED", "REMOVED"] } },
      data: {
        state: "INVITED",
        role,
        seesDocuments,
        invitedByUserId: patientUserId,
        declinedAt: null,
        removedAt: null,
      },
    });
    const added =
      again.count ||
      (
        await tx.tourismCaseMember.createMany({
          data: [
            { ...key, role, seesDocuments, invitedByUserId: patientUserId },
          ],
          skipDuplicates: true,
        })
      ).count;
    if (!added) {
      // Asked again before an answer: the last choice counts. Accepted: no change.
      await tx.tourismCaseMember.updateMany({
        where: { ...key, state: "INVITED" },
        data: { role, seesDocuments },
      });
      return;
    }
    const member = await tx.tourismCaseMember.findUniqueOrThrow({
      where: { caseId_userId: key },
      select: { id: true },
    });
    await recordTourismEvent(tx, {
      caseId,
      actorUserId: patientUserId,
      type: "member_invited",
      data: { memberId: member.id, role },
      visibility: "STAFF",
    });
  });
  return { ok: true };
}

/** Take back an invitation that was not answered yet. Same answer for all. */
export async function withdrawTourismInvite(
  db: PrismaClient,
  patientUserId: string,
  caseId: string,
  input: { phone: string },
  now = new Date(),
): Promise<{ ok: true }> {
  await requireTourismPatient(db, patientUserId, caseId);
  const invitee = await findByPhone(db, readPhone(input.phone));
  if (invitee) {
    const member = await db.tourismCaseMember.findUnique({
      where: { caseId_userId: { caseId, userId: invitee.id } },
    });
    if (member) {
      await setState(db, member, {
        from: ["INVITED"],
        state: "REMOVED",
        actorUserId: patientUserId,
        now,
      });
    }
  }
  return { ok: true };
}

type MemberRow = { id: string; caseId: string; role: TourismMemberRoleName };

/** Conditional on the state it was read in: a second call changes nothing. */
async function setState(
  db: PrismaClient,
  member: MemberRow,
  to: {
    from: ("INVITED" | "ACCEPTED")[];
    state: "ACCEPTED" | "DECLINED" | "REMOVED";
    actorUserId: string;
    now: Date;
  },
): Promise<boolean> {
  const { type, stamp } = {
    ACCEPTED: { type: "member_accepted", stamp: { acceptedAt: to.now } },
    DECLINED: { type: "member_declined", stamp: { declinedAt: to.now } },
    REMOVED: { type: "member_removed", stamp: { removedAt: to.now } },
  }[to.state] as {
    type: "member_accepted" | "member_declined" | "member_removed";
    stamp: object;
  };
  return db.$transaction(async (tx) => {
    if (to.state === "ACCEPTED") {
      await lockOpenTourismCase(tx, member.caseId);
      await assertTourismMemberPlace(tx, member.caseId);
    }
    const { count } = await tx.tourismCaseMember.updateMany({
      where: { id: member.id, state: { in: to.from } },
      data: { state: to.state, ...stamp },
    });
    if (count === 0) return false;
    const after = await tx.tourismCaseMember.findUniqueOrThrow({
      where: { id: member.id },
      select: { acceptedAt: true },
    });
    await recordTourismEvent(tx, {
      caseId: member.caseId,
      actorUserId: to.actorUserId,
      type,
      data: { memberId: member.id, role: member.role },
      // Until someone accepts, the patient is not told that the account exists.
      visibility: after.acceptedAt ? "PATIENT" : "STAFF",
    });
    return true;
  });
}

export type TourismInvitationDto = {
  id: string;
  role: TourismMemberRoleName;
  patientName: string;
  seesDocuments: boolean;
  invitedAt: string;
};

/** Open invitations for this user. Nothing about the case until they accept. */
export async function listMyTourismInvitations(
  db: PrismaClient,
  userId: string,
): Promise<TourismInvitationDto[]> {
  await assertTourismOn(db);
  const rows = await db.tourismCaseMember.findMany({
    where: {
      userId,
      state: "INVITED",
      case: { status: { notIn: [...TOURISM_TERMINAL_STATUSES] } },
    },
    include: { case: { select: { patient: { select: { name: true } } } } },
    orderBy: { updatedAt: "desc" },
    take: 50,
  });
  return rows.map((r) => ({
    id: r.id,
    role: r.role,
    patientName: r.case.patient.name,
    seesDocuments: r.seesDocuments,
    invitedAt: r.updatedAt.toISOString(),
  }));
}

/** Only the invited person can answer their own invitation. */
export async function answerTourismInvite(
  db: PrismaClient,
  userId: string,
  memberId: string,
  answer: "accept" | "decline",
  now = new Date(),
): Promise<{ ok: true; caseId: string | null }> {
  await assertTourismOn(db);
  const accept = answer === "accept";
  if (!accept && answer !== "decline") tourismInvalid("Accept or decline.");
  const member = await db.tourismCaseMember.findFirst({
    where: { id: memberId, userId, state: "INVITED" },
    include: {
      case: { select: { id: true, reference: true, patientUserId: true } },
    },
  });
  if (!member) notFound();
  const done = await setState(db, member, {
    from: ["INVITED"],
    state: accept ? "ACCEPTED" : "DECLINED",
    actorUserId: userId,
    now,
  });
  if (!done) notFound();
  if (accept) {
    const c = member.case;
    await sendTourismNotice(db, c.patientUserId, "joined", c);
  }
  return { ok: true, caseId: accept ? member.caseId : null };
}

/** Remove someone who had accepted. Access ends at once, on closed cases too. */
export async function removeTourismMember(
  db: PrismaClient,
  patientUserId: string,
  caseId: string,
  memberId: string,
  now = new Date(),
): Promise<{ ok: true }> {
  await requireTourismPatient(db, patientUserId, caseId);
  const member = await db.tourismCaseMember.findFirst({
    where: { id: memberId, caseId, acceptedAt: { not: null } },
  });
  if (!member) {
    throw new AuthorizationError("NOT_FOUND", "Member not found.", 404);
  }
  await setState(db, member, {
    from: ["INVITED", "ACCEPTED"],
    state: "REMOVED",
    actorUserId: patientUserId,
    now,
  });
  return { ok: true };
}

/** The patient lets an active helper see the health details, or stops it. */
export async function setTourismMemberAccess(
  db: PrismaClient,
  patientUserId: string,
  caseId: string,
  memberId: string,
  seesDocuments: boolean,
): Promise<{ ok: true }> {
  await requireTourismPatient(db, patientUserId, caseId);
  await db.$transaction(async (tx) => {
    const member = await tx.tourismCaseMember.findFirst({
      where: { id: memberId, caseId, state: "ACCEPTED" },
      select: { id: true, role: true },
    });
    if (!member) {
      throw new AuthorizationError("NOT_FOUND", "Member not found.", 404);
    }
    const { count } = await tx.tourismCaseMember.updateMany({
      where: {
        id: memberId,
        state: "ACCEPTED",
        seesDocuments: !seesDocuments,
      },
      data: { seesDocuments },
    });
    if (count === 0) return;
    await recordTourismEvent(tx, {
      caseId,
      actorUserId: patientUserId,
      type: "member_access_changed",
      data: { memberId, role: member.role, seesDetails: seesDocuments },
      visibility: "PATIENT",
    });
  });
  return { ok: true };
}

export type TourismMemberDto = {
  id: string;
  name: string;
  role: TourismMemberRoleName;
  state: "INVITED" | "ACCEPTED" | "DECLINED" | "REMOVED";
  seesDocuments: boolean;
  acceptedAt: string | null;
  removedAt: string | null;
};

/**
 * Patient: people who have accepted at some point (a first, unanswered
 * invitation is left out, as it would show that the account exists).
 * Staff: everyone. Members do not see each other.
 */
export async function listTourismMembers(
  db: PrismaClient,
  viewerUserId: string,
  caseId: string,
): Promise<TourismMemberDto[]> {
  const { access } = await requireTourismAccess(db, viewerUserId, caseId);
  if (!access.actor) denyTourismAction();
  const rows = await db.tourismCaseMember.findMany({
    where: {
      caseId,
      ...(access.actor === "staff" ? {} : { acceptedAt: { not: null } }),
    },
    include: { user: { select: { name: true } } },
    orderBy: { createdAt: "asc" },
  });
  return rows.map((r) => ({
    id: r.id,
    name: r.user.name,
    role: r.role,
    state: r.state,
    seesDocuments: r.seesDocuments,
    acceptedAt: r.acceptedAt?.toISOString() ?? null,
    removedAt: r.removedAt?.toISOString() ?? null,
  }));
}
