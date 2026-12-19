import type { HealthConcernKind, PrismaClient } from "@docbook/database";
import {
  healthConcernCreateSchema,
  healthConcernUpdateSchema,
} from "@docbook/validation";
import { AuthorizationError } from "../authz/permissions";
import { ttlCache } from "./memo";

/** What the matcher needs from a problem or body area. */
export type ConcernLike = {
  slug: string;
  name: string;
  hindiName: string | null;
  kind: HealthConcernKind;
  keywords: string[];
  sortOrder: number;
  speciality: { slug: string; name: string };
};

export type PublicHealthConcern = ConcernLike & {
  id: string;
  icon: string | null;
};

/**
 * Lower-case, drop apostrophes, turn punctuation into spaces. Letters of any
 * script (and Devanagari vowel signs) are kept so Hindi keywords match.
 */
export function normalizeConcernText(text: string): string {
  return text
    .normalize("NFC")
    .toLowerCase()
    .replace(/['’`]/g, "")
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
    .trim();
}

function tokens(text: string): string[] {
  const n = normalizeConcernText(text);
  return n ? n.split(" ") : [];
}

/** Same word, allowing a plain plural ("pimple" / "pimples"). */
function sameWord(a: string, b: string): boolean {
  return a === b || `${a}s` === b || a === `${b}s`;
}

function containsPhrase(text: string[], phrase: string[]): boolean {
  if (!phrase.length || phrase.length > text.length) return false;
  for (let i = 0; i + phrase.length <= text.length; i++) {
    let ok = true;
    for (let j = 0; j < phrase.length; j++) {
      if (!sameWord(text[i + j] as string, phrase[j] as string)) {
        ok = false;
        break;
      }
    }
    if (ok) return true;
  }
  return false;
}

/**
 * Best problem or body area for typed text ("daant dard", "Tooth pain",
 * "बुखार"). Matches whole words only; the longest matching phrase wins, then
 * problems over body areas, then the admin's order. Null when nothing matches.
 */
export function matchHealthConcern<T extends ConcernLike>(
  text: string,
  concerns: readonly T[],
): T | null {
  const words = tokens(text);
  if (!words.length) return null;
  let best: { concern: T; score: number } | null = null;
  for (const concern of concerns) {
    const phrases = [concern.name, concern.hindiName ?? "", ...concern.keywords];
    let longest = 0;
    for (const p of phrases) {
      const pt = tokens(p);
      if (pt.length > longest && containsPhrase(words, pt)) longest = pt.length;
    }
    if (!longest) continue;
    const score = longest * 10 + (concern.kind === "PROBLEM" ? 1 : 0);
    if (
      !best ||
      score > best.score ||
      (score === best.score && concern.sortOrder < best.concern.sortOrder)
    ) {
      best = { concern, score };
    }
  }
  return best?.concern ?? null;
}

const SPECIALIST_NOUNS: Record<string, string> = {
  "general-physician": "general physicians",
  "family-medicine": "family doctors",
  "internal-medicine": "physicians",
  dentistry: "dentists",
  cardiology: "cardiologists",
  dermatology: "dermatologists",
  pediatrics: "child specialists",
  orthopedics: "orthopaedic doctors",
  gynecology: "gynaecologists",
  obstetrics: "obstetricians",
  ent: "ENT doctors",
  ophthalmology: "eye specialists",
  neurology: "neurologists",
  psychiatry: "psychiatrists",
  psychology: "psychologists",
  gastroenterology: "gastroenterologists",
  pulmonology: "lung specialists",
  urology: "urologists",
  nephrology: "kidney specialists",
  endocrinology: "endocrinologists",
  diabetology: "diabetes specialists",
  "dietetics-nutrition": "dietitians",
  oncology: "oncologists",
  physiotherapy: "physiotherapists",
};

/** Plural word for the doctors of a speciality ("dentists"), for calm summary lines. */
export function specialistNoun(slug: string, name: string): string {
  return SPECIALIST_NOUNS[slug] ?? `${name} doctors`;
}

// ── data ────────────────────────────────────────────────────────────────

const concernCache = ttlCache<PublicHealthConcern[]>(5 * 60 * 1000);

/** Active problems and body areas whose speciality is active (cached 5 min). */
export async function listActiveHealthConcerns(
  db: PrismaClient,
): Promise<PublicHealthConcern[]> {
  return concernCache.get("active", async () => {
    const rows = await db.healthConcern.findMany({
      where: { isActive: true, speciality: { isActive: true } },
      orderBy: [{ kind: "asc" }, { sortOrder: "asc" }, { name: "asc" }],
      select: {
        id: true,
        slug: true,
        name: true,
        hindiName: true,
        kind: true,
        keywords: true,
        icon: true,
        sortOrder: true,
        speciality: { select: { slug: true, name: true } },
      },
    });
    return rows;
  });
}

/** Problem or body area implied by search text, from the live list. */
export async function findHealthConcernForText(
  db: PrismaClient,
  text: string,
): Promise<PublicHealthConcern | null> {
  if (!text.trim()) return null;
  const concerns = await listActiveHealthConcerns(db).catch(() => []);
  return matchHealthConcern(text, concerns);
}

// ── admin ───────────────────────────────────────────────────────────────

export async function listAdminHealthConcerns(db: PrismaClient) {
  return db.healthConcern.findMany({
    orderBy: [{ kind: "asc" }, { sortOrder: "asc" }, { name: "asc" }],
    include: { speciality: { select: { id: true, slug: true, name: true } } },
  });
}

function concernSlug(name: string): string {
  return (
    normalizeConcernText(name.normalize("NFKD").replace(/\p{M}/gu, ""))
      .replace(/[^a-z0-9 ]/g, "")
      .trim()
      .replace(/\s+/g, "-") || "concern"
  );
}

function uniqueKeywords(list: string[]): string[] {
  return [...new Set(list.map((k) => k.trim().toLowerCase()).filter(Boolean))];
}

function rethrowDuplicate(error: unknown): never {
  if (error && typeof error === "object" && "code" in error && (error as { code: string }).code === "P2002") {
    throw new AuthorizationError("CONCERN_EXISTS", "A problem or body area with that address already exists.", 409);
  }
  throw error;
}

async function assertSpeciality(db: PrismaClient, id: string) {
  const s = await db.speciality.findUnique({ where: { id }, select: { id: true } });
  if (!s) throw new AuthorizationError("VALIDATION_ERROR", "Pick a speciality from the list.", 400);
}

export async function createHealthConcern(db: PrismaClient, raw: unknown, actorId: string) {
  const parsed = healthConcernCreateSchema.safeParse(raw);
  if (!parsed.success) {
    throw new AuthorizationError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Check the form.", 400);
  }
  const input = parsed.data;
  await assertSpeciality(db, input.specialityId);
  try {
    const row = await db.$transaction(async (tx) => {
      const created = await tx.healthConcern.create({
        data: {
          slug: input.slug || concernSlug(input.name),
          name: input.name,
          hindiName: input.hindiName,
          kind: input.kind,
          keywords: uniqueKeywords(input.keywords),
          icon: input.icon,
          specialityId: input.specialityId,
          sortOrder: input.sortOrder ?? 0,
          isActive: input.isActive ?? true,
        },
      });
      await tx.auditLog.create({
        data: {
          actorId,
          action: "admin.health_concern_created",
          entityType: "health_concern",
          entityId: created.id,
          metadata: { name: created.name, slug: created.slug },
        },
      });
      return created;
    });
    concernCache.clear();
    return row;
  } catch (error) {
    rethrowDuplicate(error);
  }
}

export async function updateHealthConcern(db: PrismaClient, id: string, raw: unknown, actorId: string) {
  const parsed = healthConcernUpdateSchema.safeParse(raw);
  if (!parsed.success) {
    throw new AuthorizationError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Check the form.", 400);
  }
  const input = parsed.data;
  const existing = await db.healthConcern.findUnique({ where: { id } });
  if (!existing) throw new AuthorizationError("NOT_FOUND", "Problem or body area not found.", 404);
  if (input.specialityId) await assertSpeciality(db, input.specialityId);
  try {
    const row = await db.$transaction(async (tx) => {
      const updated = await tx.healthConcern.update({
        where: { id },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.hindiName !== undefined ? { hindiName: input.hindiName } : {}),
          ...(input.slug ? { slug: input.slug } : {}),
          ...(input.kind ? { kind: input.kind } : {}),
          ...(input.keywords ? { keywords: uniqueKeywords(input.keywords) } : {}),
          ...(input.icon !== undefined ? { icon: input.icon } : {}),
          ...(input.specialityId ? { specialityId: input.specialityId } : {}),
          ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
          ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        },
      });
      await tx.auditLog.create({
        data: {
          actorId,
          action: "admin.health_concern_updated",
          entityType: "health_concern",
          entityId: id,
          metadata: { name: updated.name, slug: updated.slug },
        },
      });
      return updated;
    });
    concernCache.clear();
    return row;
  } catch (error) {
    rethrowDuplicate(error);
  }
}

export async function deleteHealthConcern(db: PrismaClient, id: string, actorId: string) {
  const existing = await db.healthConcern.findUnique({ where: { id } });
  if (!existing) throw new AuthorizationError("NOT_FOUND", "Problem or body area not found.", 404);
  await db.$transaction([
    db.healthConcern.delete({ where: { id } }),
    db.auditLog.create({
      data: {
        actorId,
        action: "admin.health_concern_deleted",
        entityType: "health_concern",
        entityId: id,
        metadata: { name: existing.name, slug: existing.slug },
      },
    }),
  ]);
  concernCache.clear();
}
