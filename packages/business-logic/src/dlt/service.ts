import type { PrismaClient } from "@docbook/database";
import type { SubmitDltTemplateInput, UpsertDltDraftInput } from "@docbook/validation";
import { AuthorizationError } from "../authz/permissions";
import { getDltProvider } from "./provider";

export async function listDltSmsTemplates(db: PrismaClient) {
  return db.notificationTemplate.findMany({
    where: { channel: "SMS" },
    orderBy: { key: "asc" },
  });
}

export async function upsertDltDraft(
  db: PrismaClient,
  actorId: string,
  input: UpsertDltDraftInput,
) {
  const row = await db.notificationTemplate.upsert({
    where: { key_channel: { key: input.key, channel: "SMS" } },
    create: {
      key: input.key,
      channel: "SMS",
      subject: input.subject ?? input.key,
      bodyText: input.bodyText,
      dltHeader: input.dltHeader.toUpperCase(),
      dltStatus: "DRAFT",
    },
    update: {
      subject: input.subject ?? input.key,
      bodyText: input.bodyText,
      dltHeader: input.dltHeader.toUpperCase(),
      dltStatus: "DRAFT",
      dltRejectionReason: null,
    },
  });
  await db.auditLog.create({
    data: {
      actorId,
      action: "dlt.draft_saved",
      entityType: "notification_template",
      entityId: row.id,
      metadata: { key: row.key, header: row.dltHeader },
    },
  });
  return row;
}

export async function submitDltTemplate(
  db: PrismaClient,
  actorId: string,
  input: SubmitDltTemplateInput,
) {
  const row = await db.notificationTemplate.findUnique({
    where: { key_channel: { key: input.key, channel: "SMS" } },
  });
  if (!row) {
    throw new AuthorizationError(
      "DLT_TEMPLATE_NOT_FOUND",
      "Save a DLT SMS draft before submitting.",
      404,
    );
  }
  if (!row.dltHeader) {
    throw new AuthorizationError(
      "DLT_HEADER_REQUIRED",
      "DLT sender header is required.",
      400,
    );
  }
  if (row.dltStatus === "APPROVED" && !input.resubmit) {
    return row;
  }

  const provider = getDltProvider();
  const result = await provider.submitTemplate({
    key: row.key,
    header: row.dltHeader,
    bodyText: row.bodyText,
    existingTemplateId: row.dltTemplateId,
  });

  const updated = await db.notificationTemplate.update({
    where: { id: row.id },
    data: {
      dltStatus: result.status === "APPROVED" ? "APPROVED" : "SUBMITTED",
      dltTemplateId: result.templateId,
      dltSubmittedAt: new Date(),
      dltApprovedAt: result.status === "APPROVED" ? new Date() : null,
      dltRejectionReason: null,
    },
  });

  await db.auditLog.create({
    data: {
      actorId,
      action: "dlt.template_submitted",
      entityType: "notification_template",
      entityId: updated.id,
      metadata: {
        provider: result.provider,
        externalRef: result.externalRef,
        templateId: result.templateId,
        status: result.status,
      },
    },
  });

  return updated;
}

export async function markDltRejected(
  db: PrismaClient,
  actorId: string,
  key: string,
  reason: string,
) {
  const row = await db.notificationTemplate.findUnique({
    where: { key_channel: { key, channel: "SMS" } },
  });
  if (!row) {
    throw new AuthorizationError(
      "DLT_TEMPLATE_NOT_FOUND",
      "SMS template not found.",
      404,
    );
  }
  const updated = await db.notificationTemplate.update({
    where: { id: row.id },
    data: {
      dltStatus: "REJECTED",
      dltRejectionReason: reason,
    },
  });
  await db.auditLog.create({
    data: {
      actorId,
      action: "dlt.template_rejected",
      entityType: "notification_template",
      entityId: updated.id,
      metadata: { reason },
    },
  });
  return updated;
}
