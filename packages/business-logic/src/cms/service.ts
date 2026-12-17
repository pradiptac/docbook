import type { PrismaClient } from "@docbook/database";
import type {
  CreateSupportTicketInput,
  UpdateSupportTicketInput,
  UpsertNotificationTemplateInput,
  UpsertSeoPageInput,
} from "@docbook/validation";
import { AuthorizationError } from "../authz/permissions";

export async function listNotificationTemplates(db: PrismaClient) {
  return db.notificationTemplate.findMany({
    orderBy: [{ channel: "asc" }, { key: "asc" }],
  });
}

export async function getNotificationTemplate(
  db: PrismaClient,
  key: string,
  channel: "EMAIL" | "PUSH" | "SMS" = "EMAIL",
) {
  return db.notificationTemplate.findUnique({
    where: { key_channel: { key, channel } },
  });
}

export async function upsertNotificationTemplate(
  db: PrismaClient,
  actorId: string,
  input: UpsertNotificationTemplateInput,
) {
  const row = await db.notificationTemplate.upsert({
    where: {
      key_channel: { key: input.key, channel: input.channel },
    },
    create: {
      key: input.key,
      channel: input.channel,
      subject: input.subject,
      bodyText: input.bodyText,
      bodyHtml: input.bodyHtml ?? null,
    },
    update: {
      subject: input.subject,
      bodyText: input.bodyText,
      bodyHtml: input.bodyHtml ?? null,
    },
  });
  await db.auditLog.create({
    data: {
      actorId,
      action: "cms.notification_template_upserted",
      entityType: "notification_template",
      entityId: row.id,
      metadata: { key: row.key, channel: row.channel },
    },
  });
  return row;
}

export async function listSeoPages(db: PrismaClient) {
  return db.seoPage.findMany({ orderBy: { path: "asc" } });
}

export async function getSeoPageByPath(db: PrismaClient, path: string) {
  return db.seoPage.findUnique({ where: { path } });
}

export async function upsertSeoPage(
  db: PrismaClient,
  actorId: string,
  input: UpsertSeoPageInput,
) {
  const row = await db.seoPage.upsert({
    where: { path: input.path },
    create: {
      path: input.path,
      title: input.title,
      description: input.description,
      noIndex: input.noIndex ?? false,
    },
    update: {
      title: input.title,
      description: input.description,
      noIndex: input.noIndex ?? false,
    },
  });
  await db.auditLog.create({
    data: {
      actorId,
      action: "cms.seo_page_upserted",
      entityType: "seo_page",
      entityId: row.id,
      metadata: { path: row.path },
    },
  });
  return row;
}

export async function deleteSeoPage(
  db: PrismaClient,
  actorId: string,
  id: string,
) {
  const existing = await db.seoPage.findUnique({ where: { id } });
  if (!existing) {
    throw new AuthorizationError("SEO_PAGE_NOT_FOUND", "SEO page not found.", 404);
  }
  await db.seoPage.delete({ where: { id } });
  await db.auditLog.create({
    data: {
      actorId,
      action: "cms.seo_page_deleted",
      entityType: "seo_page",
      entityId: id,
      metadata: { path: existing.path },
    },
  });
}

export async function createSupportTicket(
  db: PrismaClient,
  input: CreateSupportTicketInput,
  userId?: string | null,
) {
  return db.supportTicket.create({
    data: {
      email: input.email.toLowerCase(),
      subject: input.subject,
      body: input.body,
      userId: userId ?? null,
    },
  });
}

const SUPPORT_TICKET_STATUSES = new Set([
  "OPEN",
  "IN_PROGRESS",
  "RESOLVED",
  "CLOSED",
] as const);

export async function listSupportTickets(
  db: PrismaClient,
  opts?: { status?: string; take?: number },
) {
  const status =
    opts?.status && SUPPORT_TICKET_STATUSES.has(opts.status as never)
      ? (opts.status as "OPEN" | "IN_PROGRESS" | "RESOLVED" | "CLOSED")
      : undefined;
  if (opts?.status && !status) {
    throw new AuthorizationError(
      "VALIDATION_ERROR",
      "Invalid support ticket status filter.",
      400,
    );
  }
  return db.supportTicket.findMany({
    where: status ? { status } : undefined,
    orderBy: { createdAt: "desc" },
    take: opts?.take ?? 100,
  });
}

export async function updateSupportTicket(
  db: PrismaClient,
  actorId: string,
  id: string,
  input: UpdateSupportTicketInput,
) {
  const existing = await db.supportTicket.findUnique({ where: { id } });
  if (!existing) {
    throw new AuthorizationError(
      "SUPPORT_TICKET_NOT_FOUND",
      "Support ticket not found.",
      404,
    );
  }
  const row = await db.supportTicket.update({
    where: { id },
    data: {
      status: input.status,
      adminNote: input.adminNote === undefined ? undefined : input.adminNote,
    },
  });
  await db.auditLog.create({
    data: {
      actorId,
      action: "cms.support_ticket_updated",
      entityType: "support_ticket",
      entityId: id,
      metadata: { status: row.status },
    },
  });
  return row;
}
