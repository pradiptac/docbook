import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { hashToken, newToken } from "../security/field-crypto";
import { lockOpenTourismCase } from "./access";
import { assertTourismOn } from "./config";
import { recordTourismEvent } from "./events";
import { tourismInvalid } from "./input";
import { TOURISM_TERMINAL_STATUSES } from "./lifecycle";
import {
  assertTourismMemberPlace,
  requireTourismPatient,
  TOURISM_MEMBER_ROLES,
  type TourismMemberRoleName,
} from "./members";
import { sendTourismNotice } from "./notices";

/*
 * Invitation links, for helpers abroad: phone codes work in India only. The
 * link opens to whoever signs in with it, so it works once, for 7 days, and
 * always starts without health details. Only a keyed hash is stored.
 */

export const TOURISM_LINK_DAYS = 7;
export const TOURISM_MAX_LIVE_LINKS = 5;
const DAY_MS = 86_400_000;

export type TourismLinkDto = {
  id: string;
  role: TourismMemberRoleName;
  state: "LIVE" | "USED" | "EXPIRED" | "WITHDRAWN";
  createdAt: string;
  expiresAt: string;
};

export async function createTourismInviteLink(
  db: PrismaClient,
  patientUserId: string,
  caseId: string,
  input: { role: TourismMemberRoleName },
  now = new Date(),
): Promise<{ id: string; token: string; expiresAt: string }> {
  await requireTourismPatient(db, patientUserId, caseId);
  const { role } = input;
  if (!TOURISM_MEMBER_ROLES.includes(role)) tourismInvalid("Choose a role.");
  const token = newToken(32);
  const expiresAt = new Date(now.getTime() + TOURISM_LINK_DAYS * DAY_MS);
  const id = await db.$transaction(async (tx) => {
    await lockOpenTourismCase(tx, caseId);
    await assertTourismMemberPlace(tx, caseId);
    // Links only. Counting phone invitations here would tell the patient which
    // numbers have an account.
    const live = await tx.tourismInviteLink.count({
      where: {
        caseId,
        usedAt: null,
        withdrawnAt: null,
        expiresAt: { gt: now },
      },
    });
    if (live >= TOURISM_MAX_LIVE_LINKS) {
      throw new AuthorizationError(
        "LIMIT_REACHED",
        `You can have up to ${TOURISM_MAX_LIVE_LINKS} open links. Withdraw one first.`,
        409,
      );
    }
    const link = await tx.tourismInviteLink.create({
      data: {
        caseId,
        role,
        tokenHash: hashToken(token),
        createdByUserId: patientUserId,
        createdAt: now,
        expiresAt,
      },
      select: { id: true },
    });
    await recordTourismEvent(tx, {
      caseId,
      actorUserId: patientUserId,
      type: "invite_link_created",
      data: { linkId: link.id },
      visibility: "STAFF",
    });
    return link.id;
  });
  return { id, token, expiresAt: expiresAt.toISOString() };
}

/** The patient's links, newest first. The address itself cannot be shown again. */
export async function listTourismInviteLinks(
  db: PrismaClient,
  patientUserId: string,
  caseId: string,
  now = new Date(),
): Promise<TourismLinkDto[]> {
  await requireTourismPatient(db, patientUserId, caseId);
  const rows = await db.tourismInviteLink.findMany({
    where: { caseId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: 20,
  });
  return rows.map((r) => ({
    id: r.id,
    role: r.role,
    state: r.usedAt
      ? "USED"
      : r.withdrawnAt
        ? "WITHDRAWN"
        : r.expiresAt <= now
          ? "EXPIRED"
          : "LIVE",
    createdAt: r.createdAt.toISOString(),
    expiresAt: r.expiresAt.toISOString(),
  }));
}

export async function withdrawTourismInviteLink(
  db: PrismaClient,
  patientUserId: string,
  caseId: string,
  linkId: string,
  now = new Date(),
): Promise<{ ok: true }> {
  await requireTourismPatient(db, patientUserId, caseId);
  await db.$transaction(async (tx) => {
    const { count } = await tx.tourismInviteLink.updateMany({
      where: { id: linkId, caseId, usedAt: null, withdrawnAt: null },
      data: { withdrawnAt: now },
    });
    if (count === 0) {
      throw new AuthorizationError(
        "NOT_FOUND",
        "This link was already used or withdrawn.",
        404,
      );
    }
    await recordTourismEvent(tx, {
      caseId,
      actorUserId: patientUserId,
      type: "invite_link_withdrawn",
      data: { linkId },
      visibility: "STAFF",
    });
  });
  return { ok: true };
}

/** Unknown, used, withdrawn, expired or closed: always the same answer. */
function linkGone(): never {
  throw new AuthorizationError(
    "INVITE_INVALID",
    "This invitation link no longer works. Ask the person who sent it for a new one.",
    404,
  );
}

async function findLiveLink(
  db: PrismaClient,
  userId: string,
  token: unknown,
  now: Date,
) {
  await assertTourismOn(db);
  if (typeof token !== "string" || !/^[\w-]{20,100}$/.test(token)) linkGone();
  const link = await db.tourismInviteLink.findUnique({
    where: { tokenHash: hashToken(token) },
    include: {
      case: {
        select: {
          id: true,
          reference: true,
          status: true,
          patientUserId: true,
          patient: { select: { name: true } },
          members: { where: { userId } },
        },
      },
    },
  });
  if (
    !link ||
    link.usedAt ||
    link.withdrawnAt ||
    link.expiresAt <= now ||
    (TOURISM_TERMINAL_STATUSES as readonly string[]).includes(link.case.status)
  ) {
    return linkGone();
  }
  if (link.case.patientUserId === userId) {
    throw new AuthorizationError(
      "OWN_INVITE",
      "This is your own invitation. Send the link to the person who will help you.",
      400,
    );
  }
  const before = link.case.members[0];
  // Someone the patient removed needs a link made after that.
  if (
    before?.state === "REMOVED" &&
    before.removedAt &&
    before.removedAt >= link.createdAt
  ) {
    return linkGone();
  }
  return { link, before };
}

export type TourismLinkPreview = {
  /** First name at most, and nothing about the case. */
  fromFirstName: string;
  role: TourismMemberRoleName;
};

export async function previewTourismInviteLink(
  db: PrismaClient,
  userId: string,
  token: unknown,
  now = new Date(),
): Promise<TourismLinkPreview> {
  const { link } = await findLiveLink(db, userId, token, now);
  return {
    fromFirstName: link.case.patient.name.trim().split(/\s+/)[0] ?? "",
    role: link.role,
  };
}

export async function acceptTourismInviteLink(
  db: PrismaClient,
  userId: string,
  token: unknown,
  now = new Date(),
): Promise<{ caseId: string }> {
  const { link, before } = await findLiveLink(db, userId, token, now);
  const { caseId } = link;
  // Already helping: nothing changes and the link stays free for someone else.
  if (before?.state === "ACCEPTED") return { caseId };

  await db.$transaction(async (tx) => {
    try {
      await lockOpenTourismCase(tx, caseId);
    } catch (error) {
      if (error instanceof AuthorizationError) linkGone();
      throw error;
    }
    await assertTourismMemberPlace(tx, caseId);
    // Of two people opening the same link, one gets it.
    const { count } = await tx.tourismInviteLink.updateMany({
      where: {
        id: link.id,
        usedAt: null,
        withdrawnAt: null,
        expiresAt: { gt: now },
      },
      data: { usedAt: now, usedByUserId: userId },
    });
    if (count === 0) linkGone();
    const data = {
      state: "ACCEPTED" as const,
      role: link.role,
      seesDocuments: false,
      invitedByUserId: link.createdByUserId,
      acceptedAt: now,
      declinedAt: null,
      removedAt: null,
    };
    const member = await tx.tourismCaseMember.upsert({
      where: { caseId_userId: { caseId, userId } },
      create: { caseId, userId, ...data },
      update: data,
      select: { id: true },
    });
    await recordTourismEvent(tx, {
      caseId,
      actorUserId: userId,
      type: "member_accepted",
      data: { memberId: member.id, role: link.role },
      visibility: "PATIENT",
    });
  });
  await sendTourismNotice(db, link.case.patientUserId, "joined", link.case);
  return { caseId };
}
