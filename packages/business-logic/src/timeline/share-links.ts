import { randomBytes } from "node:crypto";
import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { hashToken } from "../security/field-crypto";
import {
  ageFromDob,
  listTimelinePeople,
  personActiveMedicines,
  personTimeline,
  resolveTimelinePerson,
  type TimelinePerson,
} from "./family-timeline";

const HOUR = 3_600_000;

/** Expiry choices for a share link. */
export const SHARE_LINK_EXPIRY = {
  "24h": { label: "24 hours", hours: 24 },
  "3d": { label: "3 days", hours: 72 },
  "7d": { label: "7 days", hours: 168 },
  "30d": { label: "30 days", hours: 720 },
} as const;
export type ShareLinkExpiry = keyof typeof SHARE_LINK_EXPIRY;

export const MAX_ACTIVE_SHARE_LINKS = 10;
export const SHARE_LABEL_MAX = 60;

/**
 * Lowercase hex: public paths with capitals are redirected to lowercase by
 * the web proxy, which would break a mixed-case token.
 */
export function newShareToken(): string {
  return randomBytes(20).toString("hex");
}

export function isShareTokenShape(token: string): boolean {
  return /^[a-f0-9]{40}$/.test(token);
}

export type ShareLinkState = "active" | "expired" | "revoked";

/** Revoked wins over expired; a link is expired from the second `expiresAt` is reached. */
export function shareLinkState(link: { expiresAt: Date; revokedAt: Date | null }, now = new Date()): ShareLinkState {
  if (link.revokedAt) return "revoked";
  if (link.expiresAt.getTime() <= now.getTime()) return "expired";
  return "active";
}

/** What a link shows: the records summary, or only current medicines and allergies (Plan E3). */
export const SHARE_LINK_KINDS = ["health", "medicines"] as const;
export type ShareLinkKind = (typeof SHARE_LINK_KINDS)[number];

export type ShareLinkDto = {
  id: string;
  kind: ShareLinkKind;
  personKey: string;
  personName: string;
  label: string | null;
  expiresAt: string;
  createdAt: string;
  viewCount: number;
  lastViewedAt: string | null;
  state: ShareLinkState;
};

function personName(people: TimelinePerson[], familyMemberId: string | null) {
  const p = familyMemberId ? people.find((x) => x.key === familyMemberId || x.selfMemberId === familyMemberId) : people[0];
  return { key: p?.key ?? (familyMemberId || "self"), name: p?.name ?? "Family member" };
}

/** The user's links, newest first (active and recently ended). */
export async function listShareLinks(db: PrismaClient, userId: string, now = new Date()): Promise<ShareLinkDto[]> {
  const [rows, people] = await Promise.all([
    db.healthShareLink.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 50 }),
    listTimelinePeople(db, userId),
  ]);
  return rows.map((r) => {
    const p = personName(people, r.familyMemberId);
    return {
      id: r.id,
      kind: (r.kind === "medicines" ? "medicines" : "health") as ShareLinkKind,
      personKey: p.key,
      personName: p.name,
      label: r.label,
      expiresAt: r.expiresAt.toISOString(),
      createdAt: r.createdAt.toISOString(),
      viewCount: r.viewCount,
      lastViewedAt: r.lastViewedAt?.toISOString() ?? null,
      state: shareLinkState(r, now),
    };
  });
}

/** Create a link. The full token is returned once; only its hash is stored. */
export async function createShareLink(
  db: PrismaClient,
  userId: string,
  input: { member?: string | null; expiry: string; label?: string | null; kind?: string | null },
  now = new Date(),
): Promise<{ link: ShareLinkDto; token: string }> {
  const spec = SHARE_LINK_EXPIRY[input.expiry as ShareLinkExpiry];
  if (!spec) throw new AuthorizationError("VALIDATION_ERROR", "Pick how long the link should work.", 400);
  const label = input.label?.trim() || null;
  const kind: ShareLinkKind = input.kind === "medicines" ? "medicines" : "health";
  if (input.kind && !(SHARE_LINK_KINDS as readonly string[]).includes(input.kind)) {
    throw new AuthorizationError("VALIDATION_ERROR", "Unknown kind of link.", 400);
  }
  if (label && label.length > SHARE_LABEL_MAX) {
    throw new AuthorizationError("VALIDATION_ERROR", `Keep the label under ${SHARE_LABEL_MAX} characters.`, 400);
  }
  const person = await resolveTimelinePerson(db, userId, input.member);
  const active = await db.healthShareLink.count({ where: { userId, revokedAt: null, expiresAt: { gt: now } } });
  if (active >= MAX_ACTIVE_SHARE_LINKS) {
    throw new AuthorizationError(
      "SHARE_LINK_LIMIT",
      `You can have up to ${MAX_ACTIVE_SHARE_LINKS} active links. Revoke one to make another.`,
      409,
    );
  }
  const token = newShareToken();
  const row = await db.healthShareLink.create({
    data: {
      userId,
      familyMemberId: person.key === "self" ? null : person.key,
      tokenHash: hashToken(token),
      kind,
      label,
      expiresAt: new Date(now.getTime() + spec.hours * HOUR),
    },
  });
  return {
    token,
    link: {
      id: row.id,
      kind,
      personKey: person.key,
      personName: person.name,
      label: row.label,
      expiresAt: row.expiresAt.toISOString(),
      createdAt: row.createdAt.toISOString(),
      viewCount: 0,
      lastViewedAt: null,
      state: "active",
    },
  };
}

export async function revokeShareLink(db: PrismaClient, userId: string, id: string, now = new Date()) {
  const res = await db.healthShareLink.updateMany({ where: { id, userId, revokedAt: null }, data: { revokedAt: now } });
  if (!res.count) throw new AuthorizationError("NOT_FOUND", "Link not found.", 404);
  return { ok: true as const };
}

/**
 * Public view of a share link. Null when the token is unknown, revoked or
 * expired. Counts the view. Shows only the one person the link was made for.
 */
async function openActiveLink(db: PrismaClient, token: string, kind: ShareLinkKind, now: Date) {
  if (!isShareTokenShape(token)) return null;
  const link = await db.healthShareLink.findUnique({ where: { tokenHash: hashToken(token) } });
  // A medicines-only link never opens the fuller records summary (and the other way round).
  if (!link || link.kind !== kind || shareLinkState(link, now) !== "active") return null;
  const people = await listTimelinePeople(db, link.userId);
  const person = link.familyMemberId
    ? people.find((p) => p.key === link.familyMemberId || p.selfMemberId === link.familyMemberId)
    : people[0];
  // Member removed since: the link no longer shows anything.
  if (!person) return null;
  await db.healthShareLink.update({
    where: { id: link.id },
    data: { viewCount: { increment: 1 }, lastViewedAt: now },
  });
  return { link, person };
}

/**
 * Plan E3: the public medicine list. Current medicines and allergies for the
 * one person the link was made for, nothing else.
 */
export async function openMedicineShareLink(db: PrismaClient, token: string, now = new Date()) {
  const opened = await openActiveLink(db, token, "medicines", now);
  if (!opened) return null;
  const { link, person } = opened;
  const familyMemberId = person.key === "self" ? null : person.key;
  const [medicines, owner, profile] = await Promise.all([
    personActiveMedicines(db, link.userId, person, now),
    db.user.findUnique({ where: { id: link.userId }, select: { name: true } }),
    db.patientHealthProfile.findUnique({
      where: { subjectKey: `${link.userId}:${familyMemberId ?? "self"}` },
      select: { allergies: true, updatedAt: true },
    }),
  ]);
  return {
    sharedBy: (owner?.name ?? "").trim().split(/\s+/)[0] || "A patient",
    expiresAt: link.expiresAt.toISOString(),
    label: link.label,
    person: { name: person.name, relationship: person.relationship, age: ageFromDob(person.dateOfBirth, now) },
    allergies: profile?.allergies ?? [],
    // Two reminders for the same medicine and dose (e.g. from two prescriptions) show once.
    medicines: medicines.filter(
      (m, i, all) =>
        all.findIndex((x) => x.medicineName.toLowerCase() === m.medicineName.toLowerCase() && x.dosage === m.dosage) === i,
    ),
    asOf: now.toISOString(),
  };
}

export async function openShareLink(db: PrismaClient, token: string, now = new Date()) {
  const opened = await openActiveLink(db, token, "health", now);
  if (!opened) return null;
  const { link, person } = opened;
  const [timeline, medicines, owner] = await Promise.all([
    personTimeline(db, link.userId, person, { months: 24, now, includeLinks: false }),
    personActiveMedicines(db, link.userId, person, now),
    db.user.findUnique({ where: { id: link.userId }, select: { name: true } }),
  ]);
  return {
    sharedBy: (owner?.name ?? "").trim().split(/\s+/)[0] || "A patient",
    expiresAt: link.expiresAt.toISOString(),
    label: link.label,
    person: {
      name: person.name,
      relationship: person.relationship,
      age: ageFromDob(person.dateOfBirth, now),
    },
    latestVitals: timeline.latestVitals,
    medicines,
    items: timeline.items.filter((i) => !i.upcoming).map((i) => ({ ...i, href: null })),
  };
}
