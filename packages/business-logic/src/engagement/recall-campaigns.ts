import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { notifyUser } from "./inbox";
import {
  RECALL_MESSAGE,
  RECALL_REASONS,
  REMIND_GAP_DAYS,
  recallList,
  type RecallReason,
  type RecallScope,
} from "./recall";

/**
 * Recall campaigns: send the "time to come back" message to everyone on the
 * recall list at once (optionally one reason, or one doctor of a clinic),
 * with an optional personal line, then see how many booked.
 */

const DAY = 86400_000;
const MAX_PER_CAMPAIGN = 500;
/** One campaign per scope and filter a day, so patients aren't flooded. */
const CAMPAIGN_GAP_HOURS = 24;
const BOOKED = [
  "PENDING_CONFIRMATION",
  "CONFIRMED",
  "CHECKED_IN",
  "IN_CONSULTATION",
  "COMPLETED",
  "NO_SHOW",
] as const;

function bad(message: string, status = 400, code = "VALIDATION_ERROR"): never {
  throw new AuthorizationError(code, message, status);
}

const scopeWhere = (scope: RecallScope) =>
  "clinicId" in scope
    ? { clinicId: scope.clinicId }
    : { doctorProfileId: scope.doctorProfileId };

/** Who a campaign with these filters would reach right now (and who'd be skipped as reminded recently). */
export async function previewRecallCampaign(
  db: PrismaClient,
  scope: RecallScope,
  input: { reason?: unknown; doctorSlug?: unknown },
  now = new Date(),
) {
  const reason = input.reason ? String(input.reason) : null;
  if (reason && !(RECALL_REASONS as readonly string[]).includes(reason))
    bad("Unknown reason.");
  const slug =
    "clinicId" in scope && input.doctorSlug ? String(input.doctorSlug) : null;
  const rows = (await recallList(db, scope, { now })).filter(
    (r) =>
      (!reason || r.reasons.some((x) => x.reason === reason)) &&
      (!slug || r.doctorSlug === slug),
  );
  const fresh = rows.filter(
    (r) =>
      !r.remindedAt ||
      now.getTime() - new Date(r.remindedAt).getTime() >= REMIND_GAP_DAYS * DAY,
  );
  return {
    reason: reason as RecallReason | null,
    doctorSlug: slug,
    rows: fresh,
    skipped: rows.length - fresh.length,
  };
}

export async function sendRecallCampaign(
  db: PrismaClient,
  actorUserId: string,
  scope: RecallScope,
  input: { reason?: unknown; doctorSlug?: unknown; message?: unknown },
  now = new Date(),
) {
  const { reason, doctorSlug, rows, skipped } = await previewRecallCampaign(
    db,
    scope,
    input,
    now,
  );
  const message =
    typeof input.message === "string"
      ? input.message.trim().slice(0, 300) || null
      : null;
  if (!rows.length)
    bad(
      "No one to send to: everyone on this list was reminded in the last week.",
    );
  if (rows.length > MAX_PER_CAMPAIGN)
    bad(
      `Up to ${MAX_PER_CAMPAIGN} patients at a time. Pick one reason or one doctor.`,
    );
  let forDoctorId: string | null = null;
  if (doctorSlug) {
    forDoctorId =
      (
        await db.doctorProfile.findUnique({
          where: { slug: doctorSlug },
          select: { id: true },
        })
      )?.id ?? null;
  }
  const recent = await db.recallCampaign.findFirst({
    where: {
      ...scopeWhere(scope),
      reason,
      forDoctorId,
      createdAt: {
        gte: new Date(now.getTime() - CAMPAIGN_GAP_HOURS * 3600_000),
      },
    },
    select: { id: true },
  });
  if (recent)
    bad(
      "You sent this campaign in the last 24 hours. Try again tomorrow.",
      429,
      "RECALL_RECENT",
    );

  const campaign = await db.recallCampaign.create({
    data: {
      ...scopeWhere(scope),
      reason,
      forDoctorId,
      message,
      createdByUserId: actorUserId,
      skippedCount: skipped,
      createdAt: now,
    },
  });
  const appts = await db.appointment.findMany({
    where: { id: { in: rows.map((r) => r.appointmentId) } },
    select: { id: true, patientUserId: true, doctorProfileId: true },
  });
  const byId = new Map(appts.map((a) => [a.id, a]));
  let sent = 0;
  for (const r of rows) {
    const a = byId.get(r.appointmentId);
    if (!a) continue;
    const top =
      (reason ? r.reasons.find((x) => x.reason === reason) : null) ??
      r.reasons[0]!;
    const msg = RECALL_MESSAGE[top.reason](r.doctorName, top.date);
    await notifyUser(
      db,
      {
        userId: a.patientUserId,
        kind: "appointment",
        title: msg.title,
        body: message ? `${message}\n\n${msg.body}` : msg.body,
        href: `/book/${r.doctorSlug}`,
      },
      { now },
    );
    await db.recallReminder.create({
      data: {
        appointmentId: a.id,
        doctorProfileId: a.doctorProfileId,
        reason: top.reason,
        sentByUserId: actorUserId,
        sentAt: now,
        campaignId: campaign.id,
      },
    });
    if (r.reasons.some((x) => x.reason === "follow_up")) {
      await db.followUp.updateMany({
        where: { appointmentId: a.id, status: "OPEN" },
        data: { remindedAt: now },
      });
    }
    sent += 1;
  }
  await db.recallCampaign.update({
    where: { id: campaign.id },
    data: { sentCount: sent },
  });
  return { id: campaign.id, sent, skipped };
}

export type RecallCampaignDto = {
  id: string;
  createdAt: string;
  reason: RecallReason | null;
  doctorName: string | null;
  message: string | null;
  sent: number;
  skipped: number;
  booked: number;
  bookedPct: number | null;
};

/** Past campaigns with how many patients booked with that doctor afterwards. */
export async function listRecallCampaigns(
  db: PrismaClient,
  scope: RecallScope,
): Promise<RecallCampaignDto[]> {
  const rows = await db.recallCampaign.findMany({
    where: scopeWhere(scope),
    orderBy: { createdAt: "desc" },
    take: 30,
  });
  const doctorIds = [
    ...new Set(rows.map((r) => r.forDoctorId).filter((x): x is string => !!x)),
  ];
  const docs = await db.doctorProfile.findMany({
    where: { id: { in: doctorIds } },
    select: { id: true, displayName: true, user: { select: { name: true } } },
  });
  const docName = new Map(
    docs.map((d) => [d.id, d.displayName?.trim() || d.user.name]),
  );
  const out: RecallCampaignDto[] = [];
  for (const c of rows) {
    const reminders = await db.recallReminder.findMany({
      where: { campaignId: c.id },
      select: {
        doctorProfileId: true,
        appointment: { select: { patientUserId: true, familyMemberId: true } },
      },
    });
    let booked = 0;
    for (const r of reminders) {
      const hit = await db.appointment.count({
        where: {
          doctorProfileId: r.doctorProfileId,
          patientUserId: r.appointment.patientUserId,
          familyMemberId: r.appointment.familyMemberId,
          createdAt: { gte: c.createdAt },
          status: { in: [...BOOKED] },
        },
      });
      if (hit) booked += 1;
    }
    out.push({
      id: c.id,
      createdAt: c.createdAt.toISOString(),
      reason: (c.reason as RecallReason | null) ?? null,
      doctorName: c.forDoctorId ? (docName.get(c.forDoctorId) ?? null) : null,
      message: c.message,
      sent: c.sentCount,
      skipped: c.skippedCount,
      booked,
      bookedPct: c.sentCount ? Math.round((booked / c.sentCount) * 100) : null,
    });
  }
  return out;
}
