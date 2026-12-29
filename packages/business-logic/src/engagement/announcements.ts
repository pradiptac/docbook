import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { requireOwnedClinic } from "../clinics/service";
import { notifyUser } from "./inbox";
import { cleanTag, doctorTagCounts, patientUsersWithTag } from "./patient-book";
import { appLink } from "./whatsapp";

const DAY = 86_400_000;
/** Keep it a friendly note, not a marketing channel. */
export const ANNOUNCEMENT_LIMIT_PER_30_DAYS = 4;
const MAX_RECIPIENTS = 5000;

type Scope = "clinic" | "doctor";
type Audience = {
  audience: "all" | "recent" | "branch" | "tag";
  months?: number | null;
  branchId?: string | null;
  /** Plan E2: doctors only, one of their patient tags. */
  tag?: string | null;
};

async function sender(db: PrismaClient, userId: string, scope: Scope) {
  if (scope === "clinic") {
    const clinic = await requireOwnedClinic(db, userId);
    const branches = await db.clinicBranch.findMany({
      where: { clinicId: clinic.id, isActive: true },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    });
    return {
      kind: "clinic" as const,
      clinicId: clinic.id,
      doctorProfileId: null,
      name: clinic.name,
      branches,
      where: { OR: [{ clinicBranch: { clinicId: clinic.id } }, { association: { clinicId: clinic.id } }] },
    };
  }
  const d = await db.doctorProfile.findUnique({
    where: { userId },
    select: { id: true, displayName: true, user: { select: { name: true } } },
  });
  if (!d) throw new AuthorizationError("DOCTOR_NOT_FOUND", "Doctor profile not found.", 404);
  return {
    kind: "doctor" as const,
    clinicId: null,
    doctorProfileId: d.id,
    name: d.displayName?.trim() || d.user.name,
    branches: [] as { id: string; name: string }[],
    where: { doctorProfileId: d.id },
  };
}

async function recipients(
  db: PrismaClient,
  s: Awaited<ReturnType<typeof sender>>,
  a: Audience,
  now: Date,
): Promise<string[]> {
  if (a.audience === "tag") {
    const tag = cleanTag(a.tag);
    if (s.kind !== "doctor" || !tag) throw new AuthorizationError("VALIDATION_ERROR", "Choose one of your patient tags.", 400);
    const ids = await patientUsersWithTag(db, s.doctorProfileId!, tag);
    return dropOptOuts(db, ids);
  }
  const months = a.audience === "recent" ? Math.min(36, Math.max(1, Math.round(a.months ?? 6))) : null;
  if (a.audience === "branch" && !s.branches.some((b) => b.id === a.branchId)) {
    throw new AuthorizationError("VALIDATION_ERROR", "Choose one of your branches.", 400);
  }
  const rows = await db.appointment.findMany({
    where: {
      ...s.where,
      status: "COMPLETED",
      ...(months ? { startsAt: { gte: new Date(now.getTime() - months * 30 * DAY) } } : {}),
      ...(a.audience === "branch" ? { clinicBranchId: a.branchId! } : {}),
    },
    distinct: ["patientUserId"],
    select: { patientUserId: true },
    take: MAX_RECIPIENTS * 2,
  });
  return dropOptOuts(db, rows.map((r) => r.patientUserId));
}

async function dropOptOuts(db: PrismaClient, ids: string[]): Promise<string[]> {
  if (!ids.length) return [];
  // Respect "clinic news" opt-outs.
  const out = await db.notificationPreference.findMany({
    where: { userId: { in: ids }, announcements: false },
    select: { userId: true },
  });
  const skip = new Set(out.map((o) => o.userId));
  return ids.filter((id) => !skip.has(id)).slice(0, MAX_RECIPIENTS);
}

export async function announcementOverview(db: PrismaClient, userId: string, scope: Scope, now = new Date(), take = 30) {
  const s = await sender(db, userId, scope);
  const since = new Date(now.getTime() - 30 * DAY);
  const where = s.clinicId ? { clinicId: s.clinicId } : { doctorProfileId: s.doctorProfileId! };
  const [history, usedThisMonth, all, recent6, recent12] = await Promise.all([
    db.announcement.findMany({ where, orderBy: { createdAt: "desc" }, take }),
    db.announcement.count({ where: { ...where, createdAt: { gte: since } } }),
    recipients(db, s, { audience: "all" }, now),
    recipients(db, s, { audience: "recent", months: 6 }, now),
    recipients(db, s, { audience: "recent", months: 12 }, now),
  ]);
  const branchCounts = await Promise.all(
    s.branches.map(async (b) => ({ ...b, count: (await recipients(db, s, { audience: "branch", branchId: b.id }, now)).length })),
  );
  // Plan E2: a doctor can write to the patients they tagged.
  const tagCounts = s.doctorProfileId
    ? await Promise.all(
        (await doctorTagCounts(db, s.doctorProfileId)).slice(0, 30).map(async (t) => ({
          tag: t.tag,
          count: (await recipients(db, s, { audience: "tag", tag: t.tag }, now)).length,
        })),
      )
    : [];
  return {
    from: s.name,
    remaining: Math.max(0, ANNOUNCEMENT_LIMIT_PER_30_DAYS - usedThisMonth),
    limit: ANNOUNCEMENT_LIMIT_PER_30_DAYS,
    audiences: { all: all.length, recent6: recent6.length, recent12: recent12.length },
    branches: branchCounts,
    tags: tagCounts,
    history: history.map((h) => ({
      id: h.id,
      title: h.title,
      body: h.body,
      href: h.href,
      audience: h.audience,
      months: h.months,
      branch: s.branches.find((b) => b.id === h.branchId)?.name ?? null,
      tag: h.tag,
      recipients: h.recipients,
      createdAt: h.createdAt.toISOString(),
    })),
  };
}

export async function sendAnnouncement(
  db: PrismaClient,
  userId: string,
  scope: Scope,
  input: Audience & { title: string; body: string; href?: string | null },
  now = new Date(),
) {
  const s = await sender(db, userId, scope);
  const title = input.title?.trim().slice(0, 120);
  const body = input.body?.trim().slice(0, 600);
  if (!title || title.length < 4) throw new AuthorizationError("VALIDATION_ERROR", "Add a short title.", 400);
  if (!body || body.length < 10) throw new AuthorizationError("VALIDATION_ERROR", "Add a message of at least a few words.", 400);
  let href = input.href?.trim() || null;
  if (href && !/^\/(?!\/)[^\s]*$/.test(href) && !/^https:\/\/[^\s]+$/.test(href)) {
    throw new AuthorizationError("VALIDATION_ERROR", "Links must start with / or https://", 400);
  }
  if (href && href.length > 300) href = href.slice(0, 300);
  if (!["all", "recent", "branch", "tag"].includes(input.audience)) {
    throw new AuthorizationError("VALIDATION_ERROR", "Choose who should get this.", 400);
  }
  const where = s.clinicId ? { clinicId: s.clinicId } : { doctorProfileId: s.doctorProfileId! };
  const used = await db.announcement.count({ where: { ...where, createdAt: { gte: new Date(now.getTime() - 30 * DAY) } } });
  if (used >= ANNOUNCEMENT_LIMIT_PER_30_DAYS) {
    throw new AuthorizationError("RATE_LIMITED", `You can send ${ANNOUNCEMENT_LIMIT_PER_30_DAYS} announcements every 30 days.`, 429);
  }
  const to = await recipients(db, s, input, now);
  if (!to.length) throw new AuthorizationError("VALIDATION_ERROR", "Nobody matches this audience yet.", 400);
  const row = await db.announcement.create({
    data: {
      clinicId: s.clinicId,
      doctorProfileId: s.doctorProfileId,
      createdByUserId: userId,
      title,
      body,
      href,
      audience: input.audience,
      months: input.audience === "recent" ? Math.round(input.months ?? 6) : null,
      branchId: input.audience === "branch" ? input.branchId ?? null : null,
      tag: input.audience === "tag" ? cleanTag(input.tag) : null,
      recipients: to.length,
    },
  });
  const link = href ?? "/patient";
  for (const id of to) {
    await notifyUser(
      db,
      { userId: id, kind: "announcement", title: `${s.name}: ${title}`, body, href: link },
      {
        now,
        whatsapp: { template: "announcement", params: [s.name, title, link.startsWith("/") ? appLink(link) : link] },
      },
    );
  }
  return { id: row.id, recipients: to.length };
}
