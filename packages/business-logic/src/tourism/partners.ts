import { randomUUID } from "node:crypto";
import type {
  Prisma,
  PrismaClient,
  TourismPartner,
  TourismPartnerStatus,
  TourismPartnerType,
} from "@docbook/database";
import { LOCALES } from "@docbook/i18n";
import { AuthorizationError } from "../authz/permissions";
import { sniffRecordMime } from "../engagement/health-record";
import { isUniqueViolation } from "../offers/lock";
import { processImageUpload } from "../storage/images";
import { getObjectStore } from "../storage/object-store";
import { isTourismOps } from "./access";
import {
  assertTourismOn,
  getTourismConfig,
  getTourismPartnerTypes,
  TOURISM_PARTNER_TYPES,
} from "./config";
import {
  readContactEmail,
  readContactPhone,
  readTourismText,
  tourismInvalid,
} from "./input";
import { noticeTourismApplication, noticeTourismPartner } from "./notices";
import { listTourismCities } from "./options";
import { NO_PHONE } from "./partner-rules";

/* A travel business: its application, proof documents and review.
 *
 *   DRAFT | REFUSED -> SUBMITTED -> APPROVED | REFUSED
 *   SUBMITTED -> DRAFT                      the applicant takes it back to edit
 *   APPROVED -> SUSPENDED -> APPROVED       Super Admins
 *
 * Every change takes the partner row lock. The role follows the approval in the
 * same transaction; see ACTIVE_PARTNER_WHERE for what opens a request. */

export const TOURISM_PARTNER_MAX_CITIES = 20;
export const TOURISM_PARTNER_MAX_DOCUMENTS = 6;
export const TOURISM_PARTNER_DOCUMENT_BYTES = 5 * 1024 * 1024;
/** Times one account can send its application in. */
export const TOURISM_PARTNER_MAX_SUBMISSIONS = 5;
export const TOURISM_PARTNER_DOCUMENT_KINDS = [
  "registration",
  "licence",
  "identity",
  "other",
] as const;
export type TourismPartnerDocumentKind =
  (typeof TOURISM_PARTNER_DOCUMENT_KINDS)[number];

function notFound(): never {
  throw new AuthorizationError("NOT_FOUND", "Not found.", 404);
}

function changed(): never {
  throw new AuthorizationError(
    "INVALID_STATE",
    "This application has changed. Refresh and try again.",
    409,
  );
}

type PartnerAudit =
  | "created"
  | "updated"
  | "submitted"
  | "taken_back"
  | "deleted"
  | "document_added"
  | "document_removed"
  | "document_opened"
  | "approved"
  | "refused"
  | "suspended"
  | "reinstated"
  | "erased"
  | "file_not_deleted";

/** Ids and fixed codes only, as for case events. */
export async function auditTourismPartner(
  db: PrismaClient | Prisma.TransactionClient,
  partnerId: string,
  actorId: string,
  action: PartnerAudit,
  metadata: Prisma.InputJsonObject = {},
): Promise<void> {
  await db.auditLog.create({
    data: {
      actorId,
      action: `tourism_partner.${action}`,
      entityType: "tourism_partner",
      entityId: partnerId,
      metadata,
    },
  });
}

export type TourismPartnerDocumentDto = {
  id: string;
  kind: TourismPartnerDocumentKind;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  createdAt: string;
};

export type TourismPartnerDto = {
  id: string;
  type: TourismPartnerType;
  status: TourismPartnerStatus;
  businessName: string | null;
  contactName: string | null;
  phone: string | null;
  email: string | null;
  cities: string[];
  languages: string[];
  about: string | null;
  registration: string | null;
  submittedAt: string | null;
  submissions: number;
  decidedAt: string | null;
  /** Why it was refused or suspended. */
  reason: string | null;
  documents: TourismPartnerDocumentDto[];
};

const DOCUMENTS = {
  documents: {
    select: {
      id: true,
      kind: true,
      fileName: true,
      contentType: true,
      sizeBytes: true,
      createdAt: true,
    },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
  },
} satisfies Prisma.TourismPartnerInclude;

function toPartnerDto(
  p: Prisma.TourismPartnerGetPayload<{ include: typeof DOCUMENTS }>,
): TourismPartnerDto {
  return {
    id: p.id,
    type: p.type,
    status: p.status,
    businessName: p.businessName,
    contactName: p.contactName,
    phone: p.phone,
    email: p.email,
    cities: p.cities,
    languages: p.languages,
    about: p.about,
    registration: p.registration,
    submittedAt: p.submittedAt?.toISOString() ?? null,
    submissions: p.submissions,
    decidedAt: p.decidedAt?.toISOString() ?? null,
    reason: p.reason,
    documents: p.documents.map((d) => ({
      ...d,
      kind: d.kind as TourismPartnerDocumentKind,
      createdAt: d.createdAt.toISOString(),
    })),
  };
}

/** The caller's own business, or null before they apply. */
export async function getMyTourismPartner(
  db: PrismaClient,
  userId: string,
): Promise<TourismPartnerDto | null> {
  await assertTourismOn(db);
  const row = await db.tourismPartner.findUnique({
    where: { ownerUserId: userId },
    include: DOCUMENTS,
  });
  return row && toPartnerDto(row);
}

/** For the menu. One indexed query, and none while the switch is off. */
export async function getTourismPartnerStatus(
  db: PrismaClient,
  userId: string,
): Promise<TourismPartnerStatus | null> {
  if (!(await getTourismConfig(db)).enabled) return null;
  const row = await db.tourismPartner.findUnique({
    where: { ownerUserId: userId },
    select: { status: true },
  });
  return row?.status ?? null;
}

export type TourismPartnerInput = {
  type: TourismPartnerType;
  businessName: string;
  contactName: string;
  phone: string;
  email?: string | null;
  cities: string[];
  languages: string[];
  about?: string | null;
  registration?: string | null;
};

async function readPartner(
  db: PrismaClient,
  input: TourismPartnerInput,
  saved: TourismPartner | null,
) {
  if (!TOURISM_PARTNER_TYPES.includes(input.type)) {
    tourismInvalid("Choose what you offer.");
  }
  const businessName = readTourismText(input.businessName, "the name", 120);
  const contactName = readTourismText(input.contactName, "the contact", 80);
  if (!businessName) tourismInvalid("Enter the name of your business.");
  if (!contactName) tourismInvalid("Enter who we can ask for.");
  const phone = readContactPhone(input.phone);
  if (!phone) tourismInvalid("Enter a phone number.");
  const cities = [...new Set(input.cities)];
  if (!cities.length || cities.length > TOURISM_PARTNER_MAX_CITIES) {
    tourismInvalid(`Choose 1 to ${TOURISM_PARTNER_MAX_CITIES} cities.`);
  }
  // A saved city stays valid after the last clinic there has gone.
  const known = new Set([
    ...(await listTourismCities(db)),
    ...(saved?.cities ?? []),
  ]);
  if (cities.some((c) => !known.has(c))) {
    tourismInvalid("Choose the cities from the list.");
  }
  const languages = [...new Set(input.languages)];
  if (
    !languages.length ||
    languages.some((l) => !(LOCALES as readonly string[]).includes(l))
  ) {
    tourismInvalid("Choose the languages you speak.");
  }
  return {
    type: input.type,
    businessName,
    contactName,
    phone,
    email: readContactEmail(input.email),
    cities,
    languages,
    about: readTourismText(input.about, "the description", 600),
    registration: readTourismText(input.registration, "the registration", 120),
  };
}

async function assertTypeOpen(db: PrismaClient, type: TourismPartnerType) {
  if (!(await getTourismPartnerTypes(db)).includes(type)) {
    throw new AuthorizationError(
      "TYPE_CLOSED",
      "We do not take applications of this kind right now.",
      409,
    );
  }
}

/** Lock the caller's own row for a change, and read it after the lock. */
async function lockMine(tx: Prisma.TransactionClient, userId: string) {
  await tx.$executeRaw`SELECT 1 FROM "tourism_partner" WHERE "ownerUserId" = ${userId} FOR UPDATE`;
  const row = await tx.tourismPartner.findUnique({
    where: { ownerUserId: userId },
    include: { _count: { select: { documents: true } } },
  });
  return row ?? notFound();
}

const editable = (status: TourismPartnerStatus) =>
  status === "DRAFT" || status === "REFUSED";

/**
 * Start or change the application. While it waits for the review nothing can
 * change. Once approved, what was checked (type, name, registration) stays;
 * contact, cities, languages and description can still change.
 */
export async function saveTourismPartner(
  db: PrismaClient,
  userId: string,
  input: TourismPartnerInput,
): Promise<TourismPartnerDto> {
  await assertTourismOn(db);
  const before = await db.tourismPartner.findUnique({
    where: { ownerUserId: userId },
  });
  if (!before) {
    // Super Admins review these and see every case.
    if (await isTourismOps(db, userId)) {
      throw new AuthorizationError(
        "FORBIDDEN",
        "An admin account cannot be a travel partner.",
        403,
      );
    }
  }
  const data = await readPartner(db, input, before);
  if (data.type !== before?.type) await assertTypeOpen(db, data.type);
  await db
    .$transaction(async (tx) => {
      if (!before) {
        const { id } = await tx.tourismPartner.create({
          data: { ...data, ownerUserId: userId },
          select: { id: true },
        });
        await auditTourismPartner(tx, id, userId, "created");
        return;
      }
      const row = await lockMine(tx, userId);
      if (row.status === "APPROVED") {
        if (
          data.type !== row.type ||
          data.businessName !== row.businessName ||
          data.registration !== row.registration
        ) {
          throw new AuthorizationError(
            "CHECKED_DETAILS",
            "The kind, name and registration were checked and cannot change.",
            409,
          );
        }
      } else if (!editable(row.status)) changed();
      await tx.tourismPartner.update({ where: { id: row.id }, data });
      await auditTourismPartner(tx, row.id, userId, "updated");
    })
    .catch((error) => {
      // Two first saves at once: the other one made the row.
      if (isUniqueViolation(error)) changed();
      throw error;
    });
  return (await getMyTourismPartner(db, userId)) ?? notFound();
}

export async function submitTourismPartner(
  db: PrismaClient,
  userId: string,
  now = new Date(),
): Promise<TourismPartnerDto> {
  await assertTourismOn(db);
  const mine = await db.tourismPartner.findUnique({
    where: { ownerUserId: userId },
    select: { type: true },
  });
  if (!mine) notFound();
  await assertTypeOpen(db, mine.type);
  await db.$transaction(async (tx) => {
    const row = await lockMine(tx, userId);
    if (!editable(row.status) || row.type !== mine.type) changed();
    if (row._count.documents === 0) {
      tourismInvalid("Add at least one document first.");
    }
    if (row.submissions >= TOURISM_PARTNER_MAX_SUBMISSIONS) {
      throw new AuthorizationError(
        "LIMIT_REACHED",
        `You can send an application ${TOURISM_PARTNER_MAX_SUBMISSIONS} times.`,
        409,
      );
    }
    await tx.tourismPartner.update({
      where: { id: row.id },
      data: {
        status: "SUBMITTED",
        submittedAt: now,
        submissions: { increment: 1 },
        reason: null,
      },
    });
    await auditTourismPartner(tx, row.id, userId, "submitted");
  });
  await noticeTourismApplication(db, userId);
  return (await getMyTourismPartner(db, userId)) ?? notFound();
}

/** Back to a draft, to change something before the review. */
export async function takeBackTourismPartner(
  db: PrismaClient,
  userId: string,
): Promise<TourismPartnerDto> {
  await assertTourismOn(db);
  await db.$transaction(async (tx) => {
    const row = await lockMine(tx, userId);
    if (row.status !== "SUBMITTED") changed();
    await tx.tourismPartner.update({
      where: { id: row.id },
      data: { status: "DRAFT" },
    });
    await auditTourismPartner(tx, row.id, userId, "taken_back");
  });
  return (await getMyTourismPartner(db, userId)) ?? notFound();
}

/* ---------------- Documents ---------------- */

/**
 * Delete files whose rows are gone. After the commit, so that a rollback keeps
 * them; a file that could not be deleted is named in the audit log.
 */
export async function deleteTourismFiles(
  db: PrismaClient,
  actorUserId: string,
  files: { partnerId: string; objectKey: string }[],
): Promise<void> {
  for (const { partnerId, objectKey } of files) {
    try {
      await getObjectStore().delete(objectKey);
    } catch {
      await auditTourismPartner(
        db,
        partnerId,
        actorUserId,
        "file_not_deleted",
        {
          objectKey,
        },
      ).catch(() => undefined);
    }
  }
}

/**
 * Keep one proof document. The type comes from the content, not from the name.
 * Photos are re-encoded, which drops their location data. Files are not scanned
 * for viruses, so they are only ever sent as a download.
 */
export async function addTourismPartnerDocument(
  db: PrismaClient,
  userId: string,
  input: { kind: string; fileName: string; body: Buffer },
): Promise<TourismPartnerDocumentDto> {
  await assertTourismOn(db);
  const { kind } = input;
  if (!(TOURISM_PARTNER_DOCUMENT_KINDS as readonly string[]).includes(kind)) {
    tourismInvalid("Choose what the document is.");
  }
  if (input.body.byteLength > TOURISM_PARTNER_DOCUMENT_BYTES) {
    throw new AuthorizationError(
      "FILE_TOO_LARGE",
      "Files can be up to 5 MB.",
      413,
    );
  }
  let sniffed: string | null = null;
  try {
    sniffed = sniffRecordMime(input.body);
  } catch {
    // Its message also offers WebP, so the one below answers.
  }
  if (
    sniffed !== "application/pdf" &&
    sniffed !== "image/png" &&
    sniffed !== "image/jpeg"
  ) {
    throw new AuthorizationError(
      "INVALID_FILE_TYPE",
      "Upload a PDF, JPG or PNG file.",
      400,
    );
  }
  const mine = await db.tourismPartner.findUnique({
    where: { ownerUserId: userId },
    select: { status: true, _count: { select: { documents: true } } },
  });
  if (!mine) notFound();
  // Before the file work; the same checks count again under the lock.
  const check = (p: { status: TourismPartnerStatus; documents: number }) => {
    if (!editable(p.status)) changed();
    if (p.documents >= TOURISM_PARTNER_MAX_DOCUMENTS) {
      throw new AuthorizationError(
        "LIMIT_REACHED",
        `You can add up to ${TOURISM_PARTNER_MAX_DOCUMENTS} documents.`,
        409,
      );
    }
  };
  check({ status: mine.status, documents: mine._count.documents });
  const file =
    sniffed === "application/pdf"
      ? { body: input.body, contentType: sniffed }
      : await processImageUpload(input.body, { forceFormat: sniffed });
  const fileName =
    input.fileName
      .replace(/[\p{C}/\\"]/gu, "")
      .trim()
      .slice(0, 120) || "document";

  let stored: { partnerId: string; objectKey: string } | null = null;
  try {
    return await db.$transaction(async (tx) => {
      const row = await lockMine(tx, userId);
      check({ status: row.status, documents: row._count.documents });
      const { objectKey, sizeBytes } = await getObjectStore().put({
        folder: `tourism-partners/${row.id}`,
        fileName: randomUUID(),
        contentType: file.contentType,
        body: file.body,
      });
      stored = { partnerId: row.id, objectKey };
      const doc = await tx.tourismPartnerDocument.create({
        data: {
          partnerId: row.id,
          kind,
          fileName,
          contentType: file.contentType,
          sizeBytes,
          objectKey,
        },
        select: DOCUMENTS.documents.select,
      });
      await auditTourismPartner(tx, row.id, userId, "document_added", {
        documentId: doc.id,
      });
      return {
        ...doc,
        kind: doc.kind as TourismPartnerDocumentKind,
        createdAt: doc.createdAt.toISOString(),
      };
    });
  } catch (error) {
    if (stored) await deleteTourismFiles(db, userId, [stored]);
    throw error;
  }
}

/** Only while the application can be changed: what was reviewed stays. */
export async function removeTourismPartnerDocument(
  db: PrismaClient,
  userId: string,
  documentId: string,
): Promise<{ ok: true }> {
  await assertTourismOn(db);
  const file = await db.$transaction(async (tx) => {
    const row = await lockMine(tx, userId);
    const doc = await tx.tourismPartnerDocument.findFirst({
      where: { id: documentId, partnerId: row.id },
      select: { id: true, partnerId: true, objectKey: true },
    });
    if (!doc) notFound();
    if (!editable(row.status)) changed();
    await tx.tourismPartnerDocument.delete({ where: { id: doc.id } });
    await auditTourismPartner(tx, row.id, userId, "document_removed", {
      documentId,
    });
    return doc;
  });
  await deleteTourismFiles(db, userId, [file]);
  return { ok: true };
}

/** The applicant's own file, or any for a Super Admin. Each admin read is audited. */
export async function readTourismPartnerDocument(
  db: PrismaClient,
  viewerUserId: string,
  documentId: string,
): Promise<{ body: Buffer; contentType: string; fileName: string }> {
  await assertTourismOn(db);
  const doc = await db.tourismPartnerDocument.findUnique({
    where: { id: documentId },
    include: { partner: { select: { ownerUserId: true } } },
  });
  if (!doc) notFound();
  if (doc.partner.ownerUserId !== viewerUserId) {
    if (!(await isTourismOps(db, viewerUserId))) notFound();
    await auditTourismPartner(
      db,
      doc.partnerId,
      viewerUserId,
      "document_opened",
      { documentId },
    );
  }
  const body = await getObjectStore()
    .get(doc.objectKey)
    .catch(() => notFound());
  return { body, contentType: doc.contentType, fileName: doc.fileName };
}

/** Delete an application that was never approved, with its files. */
export async function deleteTourismPartner(
  db: PrismaClient,
  userId: string,
): Promise<{ ok: true }> {
  await assertTourismOn(db);
  const files = await db.$transaction(async (tx) => {
    const row = await lockMine(tx, userId);
    // After a refusal it stays, so that starting over does not hide it.
    if (row.status !== "DRAFT" || row.submissions > 0) changed();
    const docs = await tx.tourismPartnerDocument.findMany({
      where: { partnerId: row.id },
      select: { partnerId: true, objectKey: true },
    });
    await tx.tourismPartner.delete({ where: { id: row.id } });
    await auditTourismPartner(tx, row.id, userId, "deleted");
    return docs;
  });
  await deleteTourismFiles(db, userId, files);
  return { ok: true };
}

/* ---------------- Review: Super Admins ---------------- */

async function requireOps(db: PrismaClient, userId: string) {
  await assertTourismOn(db);
  if (!(await isTourismOps(db, userId))) notFound();
}

export const TOURISM_PARTNER_REVIEW_STATUSES = [
  "SUBMITTED",
  "APPROVED",
  "SUSPENDED",
  "REFUSED",
] as const satisfies readonly TourismPartnerStatus[];
export type TourismPartnerReviewStatus =
  (typeof TOURISM_PARTNER_REVIEW_STATUSES)[number];

export type TourismPartnerReviewDto = TourismPartnerDto & {
  ownerUserId: string;
  ownerName: string;
};

/** Businesses to review, longest waiting first. Drafts are not shown. */
export async function listTourismPartnersForReview(
  db: PrismaClient,
  staffUserId: string,
  status: TourismPartnerReviewStatus,
): Promise<{
  partners: TourismPartnerReviewDto[];
  counts: Record<TourismPartnerReviewStatus, number>;
}> {
  await requireOps(db, staffUserId);
  const [rows, groups] = await Promise.all([
    db.tourismPartner.findMany({
      where: { status },
      include: { ...DOCUMENTS, owner: { select: { name: true } } },
      orderBy: [
        status === "SUBMITTED" ? { submittedAt: "asc" } : { decidedAt: "desc" },
        { id: "asc" },
      ],
      take: 1000,
    }),
    db.tourismPartner.groupBy({ by: ["status"], _count: { _all: true } }),
  ]);
  const count = (s: TourismPartnerStatus) =>
    groups.find((g) => g.status === s)?._count._all ?? 0;
  return {
    partners: rows.map((r) => ({
      ...toPartnerDto(r),
      ownerUserId: r.ownerUserId,
      ownerName: r.owner.name,
    })),
    counts: Object.fromEntries(
      TOURISM_PARTNER_REVIEW_STATUSES.map((s) => [s, count(s)]),
    ) as Record<TourismPartnerReviewStatus, number>,
  };
}

const DECISIONS = {
  approve: { from: "SUBMITTED", to: "APPROVED", audit: "approved" },
  refuse: { from: "SUBMITTED", to: "REFUSED", audit: "refused" },
  suspend: { from: "APPROVED", to: "SUSPENDED", audit: "suspended" },
  reinstate: { from: "SUSPENDED", to: "APPROVED", audit: "reinstated" },
} as const satisfies Record<
  string,
  { from: TourismPartnerStatus; to: TourismPartnerStatus; audit: PartnerAudit }
>;
export type TourismPartnerDecision = keyof typeof DECISIONS;

/**
 * Decide on an application, or suspend and reinstate. `submissions` is the one
 * on the reviewer's screen, so a changed application is not approved unread.
 * A suspension also takes back every phone number this partner was given.
 */
export async function decideTourismPartner(
  db: PrismaClient,
  staffUserId: string,
  partnerId: string,
  input: {
    answer: TourismPartnerDecision;
    submissions: number;
    reason?: string | null;
  },
  now = new Date(),
): Promise<{ ok: true }> {
  await requireOps(db, staffUserId);
  const move = DECISIONS[input.answer];
  if (!move) tourismInvalid("Choose a decision.");
  const ends = move.to === "REFUSED" || move.to === "SUSPENDED";
  const reason = ends ? readTourismText(input.reason, "the reason", 500) : null;
  if (ends && !reason) {
    tourismInvalid("Write the reason. The applicant reads it.");
  }
  const ownerUserId = await db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT 1 FROM "tourism_partner" WHERE "id" = ${partnerId} FOR UPDATE`;
    const row = await tx.tourismPartner.findUnique({
      where: { id: partnerId },
    });
    if (!row) notFound();
    if (row.status !== move.from || row.submissions !== input.submissions) {
      changed();
    }
    // The details of an erased account are gone: there is nothing to approve.
    if (move.to === "APPROVED" && !row.businessName) changed();
    if (row.ownerUserId === staffUserId) {
      throw new AuthorizationError(
        "FORBIDDEN",
        "Another admin must decide on your own business.",
        403,
      );
    }
    await tx.tourismPartner.update({
      where: { id: partnerId },
      data: {
        status: move.to,
        reason,
        decidedAt: now,
        decidedByUserId: staffUserId,
      },
    });
    // The approval is the only reason to have this role.
    const role = { userId: row.ownerUserId, role: "TOURISM_PARTNER" as const };
    if (move.to === "APPROVED") {
      await tx.userRole.createMany({ data: [role], skipDuplicates: true });
    } else if (move.to === "SUSPENDED") {
      await tx.userRole.deleteMany({ where: role });
      await tx.tourismPartnerRequest.updateMany({
        where: { partnerId, sharedPhone: { not: null } },
        data: NO_PHONE,
      });
    }
    await auditTourismPartner(tx, partnerId, staffUserId, move.audit);
    return row.ownerUserId;
  });
  await noticeTourismPartner(db, ownerUserId, "review");
  return { ok: true };
}
