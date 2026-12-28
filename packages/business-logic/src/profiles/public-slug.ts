import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { RESERVED_CLINIC_SLUGS } from "../clinics/slug";
import { RESERVED_DOCTOR_SLUGS } from "../doctors/slug";
import { formatIstDate } from "../utils/date-format";

/**
 * Public profile addresses (/doctor/<slug>, /clinic/<slug>) that doctors
 * and clinics choose themselves, like a social page username. Old
 * addresses keep working through permanent redirects.
 */

export type SlugKind = "doctor" | "clinic";

export const SLUG_MIN = 3;
export const SLUG_MAX = 40;
export const SLUG_COOLDOWN_DAYS = 30;

/** Lowercase letters, digits and single hyphens; starts and ends with a letter or digit. */
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Words that are never available: routes, brand and confusing names. */
const GLOBAL_RESERVED = new Set([
  "account", "admin", "assistant", "assistants", "invite", "administrator", "api", "app", "auth", "book", "booking", "bookings", "cms", "coordinator", "dashboard", "doctor",
  "doctors", "clinic", "clinics", "docbook", "doctorx", "edit", "help", "home", "login", "logout", "me", "new", "null",
  "official", "pages", "partner", "partners", "patient", "patients", "privacy", "root", "search", "signin", "signup", "staff", "support",
  "system", "telemedicine", "terms", "undefined", "verify", "www",
]);

export type SlugCheck = {
  slug: string;
  available: boolean;
  /** Why it can't be used (null when available). */
  reason: null | "too_short" | "too_long" | "invalid" | "reserved" | "taken" | "unchanged";
  message: string;
  suggestions: string[];
};

/** Turn typed text into a slug candidate: "Dr. Asha Rao" -> "dr-asha-rao". */
export function normalizeSlugInput(raw: string): string {
  return raw
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .replace(/[\s_.]+/g, "-")
    .replace(/[^a-z0-9-]/g, "")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, SLUG_MAX);
}

export function slugFormatProblem(slug: string, kind: SlugKind): SlugCheck["reason"] {
  if (slug.length < SLUG_MIN) return "too_short";
  if (slug.length > SLUG_MAX) return "too_long";
  if (!SLUG_RE.test(slug)) return "invalid";
  if (/^\d+$/.test(slug)) return "invalid";
  const portal = kind === "doctor" ? RESERVED_DOCTOR_SLUGS : RESERVED_CLINIC_SLUGS;
  if (GLOBAL_RESERVED.has(slug) || portal.has(slug) || RESERVED_DOCTOR_SLUGS.has(slug) || RESERVED_CLINIC_SLUGS.has(slug)) {
    return "reserved";
  }
  return null;
}

const MESSAGES: Record<NonNullable<SlugCheck["reason"]>, string> = {
  too_short: `Use at least ${SLUG_MIN} characters.`,
  too_long: `Use at most ${SLUG_MAX} characters.`,
  invalid: "Use lowercase letters, numbers and single hyphens (not only numbers).",
  reserved: "This address is reserved.",
  taken: "This address is already taken.",
  unchanged: "This is already your address.",
};

async function isTaken(db: PrismaClient, kind: SlugKind, slug: string, selfId: string | null) {
  const owner =
    kind === "doctor"
      ? await db.doctorProfile.findUnique({ where: { slug }, select: { id: true } })
      : await db.clinic.findUnique({ where: { slug }, select: { id: true } });
  if (owner && owner.id !== selfId) return true;
  // An old address of someone else stays reserved so their shared links keep working.
  const redirect = await db.slugRedirect.findUnique({ where: { kind_oldSlug: { kind, oldSlug: slug } } });
  return Boolean(redirect && redirect.targetId !== selfId);
}

/** Free variants of a base slug, most natural first. */
export async function suggestSlugs(
  db: PrismaClient,
  kind: SlugKind,
  base: string,
  hints: string[] = [],
  selfId: string | null = null,
): Promise<string[]> {
  const root = normalizeSlugInput(base).slice(0, SLUG_MAX - 8) || kind;
  const extras = hints.map(normalizeSlugInput).filter(Boolean);
  const candidates = [
    ...(kind === "doctor" && !root.startsWith("dr-") ? [`dr-${root}`] : []),
    ...extras.map((h) => `${root}-${h}`.slice(0, SLUG_MAX)),
    ...(kind === "clinic" ? [`${root}-clinic`] : []),
    `${root}-care`,
    ...[1, 2, 3, 7, 24].map((n) => `${root}-${n}`),
  ];
  const out: string[] = [];
  for (const c of [...new Set(candidates)]) {
    if (out.length >= 4) break;
    if (slugFormatProblem(c, kind)) continue;
    if (!(await isTaken(db, kind, c, selfId))) out.push(c);
  }
  return out;
}

export async function checkSlugAvailability(
  db: PrismaClient,
  input: { kind: SlugKind; slug: string; selfId?: string | null; currentSlug?: string | null; hints?: string[] },
): Promise<SlugCheck> {
  const slug = normalizeSlugInput(input.slug);
  const selfId = input.selfId ?? null;
  if (input.currentSlug && slug === input.currentSlug) {
    return { slug, available: false, reason: "unchanged", message: MESSAGES.unchanged, suggestions: [] };
  }
  const problem = slugFormatProblem(slug, input.kind);
  const taken = !problem && (await isTaken(db, input.kind, slug, selfId));
  const reason = problem ?? (taken ? "taken" : null);
  if (!reason) return { slug, available: true, reason: null, message: "Available.", suggestions: [] };
  const suggestions =
    reason === "taken" || reason === "reserved"
      ? await suggestSlugs(db, input.kind, slug, input.hints ?? [], selfId)
      : [];
  return { slug, available: false, reason, message: MESSAGES[reason], suggestions };
}

export function nextSlugChangeAt(changedAt: Date | null | undefined): Date | null {
  if (!changedAt) return null;
  const next = new Date(changedAt.getTime() + SLUG_COOLDOWN_DAYS * 86_400_000);
  return next.getTime() > Date.now() ? next : null;
}

/** Record an old address so it redirects to the profile's current one. */
export async function rememberOldSlug(
  db: Pick<PrismaClient, "slugRedirect">,
  kind: SlugKind,
  oldSlug: string,
  targetId: string,
) {
  await db.slugRedirect.upsert({
    where: { kind_oldSlug: { kind, oldSlug } },
    create: { kind, oldSlug, targetId },
    update: { targetId },
  });
}

/** Change a doctor's or clinic's public address. */
export async function changePublicSlug(
  db: PrismaClient,
  input: { kind: SlugKind; entityId: string; slug: string; actorId: string; ignoreCooldown?: boolean },
) {
  const entity =
    input.kind === "doctor"
      ? await db.doctorProfile.findUnique({ where: { id: input.entityId }, select: { id: true, slug: true, slugChangedAt: true } })
      : await db.clinic.findUnique({ where: { id: input.entityId }, select: { id: true, slug: true, slugChangedAt: true } });
  if (!entity) throw new AuthorizationError("NOT_FOUND", "Profile not found.", 404);

  const next = nextSlugChangeAt(entity.slugChangedAt);
  if (next && !input.ignoreCooldown) {
    throw new AuthorizationError(
      "SLUG_COOLDOWN",
      `You can change your address again on ${formatIstDate(next)}.`,
      429,
    );
  }
  const check = await checkSlugAvailability(db, {
    kind: input.kind,
    slug: input.slug,
    selfId: entity.id,
    currentSlug: entity.slug,
  });
  if (!check.available) {
    throw new AuthorizationError(check.reason === "taken" ? "SLUG_TAKEN" : "INVALID_SLUG", check.message, 409);
  }

  try {
    await db.$transaction(async (tx) => {
      if (input.kind === "doctor") {
        await tx.doctorProfile.update({ where: { id: entity.id }, data: { slug: check.slug, slugChangedAt: new Date() } });
      } else {
        await tx.clinic.update({ where: { id: entity.id }, data: { slug: check.slug, slugChangedAt: new Date() } });
      }
      // Reclaiming one of your own old addresses: it's live again, not a redirect.
      await tx.slugRedirect.deleteMany({ where: { kind: input.kind, oldSlug: check.slug } });
      await rememberOldSlug(tx, input.kind, entity.slug, entity.id);
      await tx.auditLog.create({
        data: {
          actorId: input.actorId,
          action: `${input.kind}.slug_changed`,
          entityType: input.kind === "doctor" ? "doctor_profile" : "clinic",
          entityId: entity.id,
          metadata: { from: entity.slug, to: check.slug },
        },
      });
    });
  } catch (e) {
    if ((e as { code?: string }).code === "P2002") {
      throw new AuthorizationError("SLUG_TAKEN", MESSAGES.taken, 409);
    }
    throw e;
  }
  return { slug: check.slug, previous: entity.slug, nextChangeAt: nextSlugChangeAt(new Date()) };
}

/** Current address for an old one, or null. */
export async function resolveSlugRedirect(db: PrismaClient, kind: SlugKind, slug: string): Promise<string | null> {
  const r = await db.slugRedirect.findUnique({ where: { kind_oldSlug: { kind, oldSlug: slug } } });
  if (!r) return null;
  const target =
    kind === "doctor"
      ? await db.doctorProfile.findUnique({ where: { id: r.targetId }, select: { slug: true } })
      : await db.clinic.findUnique({ where: { id: r.targetId }, select: { slug: true } });
  return target && target.slug !== slug ? target.slug : null;
}
