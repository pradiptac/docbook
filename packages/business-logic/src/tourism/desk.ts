import type { Prisma, PrismaClient } from "@docbook/database";
import { isValidIsoDate } from "../appointments/time";
import { AuthorizationError } from "../authz/permissions";
import { dateOnly, istDateString } from "../engagement/dates";
import {
  isTourismOps,
  lockOpenTourismCase,
  requireTourismStaff,
  TOURISM_COORDINATOR_ROLES,
} from "./access";
import { assertTourismOn } from "./config";
import { recordTourismEvent } from "./events";
import { readTourismText, tourismInvalid } from "./input";
import { TOURISM_TERMINAL_STATUSES } from "./lifecycle";

/* What coordinators and ops write on a case. Nothing here answers a patient or
 * a member, whatever their other roles are. */

const day = (d: Date | null) => d?.toISOString().slice(0, 10) ?? null;

export type TourismDeskInput = {
  /** The patient sees it. Empty clears it, and the due date with it. */
  nextAction?: string | null;
  /** YYYY-MM-DD, IST day. */
  nextActionDue?: string | null;
  urgent?: boolean;
};

export async function updateTourismDesk(
  db: PrismaClient,
  staffUserId: string,
  caseId: string,
  input: TourismDeskInput,
  now = new Date(),
): Promise<{ ok: true }> {
  await requireTourismStaff(db, staffUserId, caseId);
  await db.$transaction(async (tx) => {
    await lockOpenTourismCase(tx, caseId);
    const saved = await tx.tourismCase.findUniqueOrThrow({
      where: { id: caseId },
      select: { nextAction: true, nextActionDue: true, urgent: true },
    });
    const data: Prisma.TourismCaseUpdateInput = {};

    if (input.nextAction !== undefined || input.nextActionDue !== undefined) {
      const text =
        input.nextAction === undefined
          ? saved.nextAction
          : readTourismText(input.nextAction, "the next step", 300);
      const savedDue = day(saved.nextActionDue);
      let due =
        input.nextActionDue === undefined
          ? savedDue
          : input.nextActionDue || null;
      if (due && due !== savedDue) {
        if (!isValidIsoDate(due)) tourismInvalid("Choose a valid due date.");
        if (due < istDateString(now)) {
          tourismInvalid("The due date cannot be past.");
        }
      }
      if (!text) {
        if (input.nextActionDue) tourismInvalid("Write the next step first.");
        due = null;
      }
      if (text !== saved.nextAction || due !== savedDue) {
        data.nextAction = text;
        data.nextActionDue = due ? dateOnly(due) : null;
        await recordTourismEvent(tx, {
          caseId,
          actorUserId: staffUserId,
          type: "next_step_updated",
          data: {},
          visibility: "PATIENT",
        });
      }
    }
    if (typeof input.urgent === "boolean" && input.urgent !== saved.urgent) {
      data.urgent = input.urgent;
      await recordTourismEvent(tx, {
        caseId,
        actorUserId: staffUserId,
        type: "urgent_changed",
        data: { urgent: input.urgent },
        visibility: "STAFF",
      });
    }
    await tx.tourismCase.update({ where: { id: caseId }, data });
  });
  return { ok: true };
}

export type TourismNoteDto = {
  id: string;
  /** Null once erased. */
  body: string | null;
  authorName: string | null;
  createdAt: string;
};

export async function addTourismNote(
  db: PrismaClient,
  staffUserId: string,
  caseId: string,
  body: string,
): Promise<{ id: string }> {
  await requireTourismStaff(db, staffUserId, caseId);
  const text = readTourismText(body, "the note", 2000);
  if (!text) tourismInvalid("Write the note first.");
  return db.$transaction(async (tx) => {
    // Open cases only, so nothing is written about a person after an erasure.
    await lockOpenTourismCase(tx, caseId);
    const note = await tx.tourismCaseNote.create({
      data: { caseId, authorUserId: staffUserId, body: text },
      select: { id: true },
    });
    await recordTourismEvent(tx, {
      caseId,
      actorUserId: staffUserId,
      type: "note_added",
      data: { noteId: note.id },
      visibility: "STAFF",
    });
    return note;
  });
}

/** Newest first. */
export async function listTourismNotes(
  db: PrismaClient,
  staffUserId: string,
  caseId: string,
): Promise<TourismNoteDto[]> {
  await requireTourismStaff(db, staffUserId, caseId);
  const rows = await db.tourismCaseNote.findMany({
    where: { caseId },
    include: { author: { select: { name: true } } },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: 200,
  });
  return rows.map((r) => ({
    id: r.id,
    body: r.body,
    authorName: r.author?.name ?? null,
    createdAt: r.createdAt.toISOString(),
  }));
}

/** Everyone who can take a case, for the ops assignment list. */
export async function listTourismCoordinators(
  db: PrismaClient,
  opsUserId: string,
): Promise<{ id: string; name: string; openCases: number }[]> {
  await assertTourismOn(db);
  if (!(await isTourismOps(db, opsUserId))) {
    throw new AuthorizationError("NOT_FOUND", "Not found.", 404);
  }
  const rows = await db.user.findMany({
    where: { roles: { some: { role: { in: [...TOURISM_COORDINATOR_ROLES] } } } },
    select: {
      id: true,
      name: true,
      _count: {
        select: {
          tourismCasesCoordinated: {
            where: { status: { notIn: [...TOURISM_TERMINAL_STATUSES] } },
          },
        },
      },
    },
    orderBy: [{ name: "asc" }, { id: "asc" }],
    take: 200,
  });
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    openCases: r._count.tourismCasesCoordinated,
  }));
}
