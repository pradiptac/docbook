import type { PrismaClient } from "@docbook/database";
import { Prisma } from "@docbook/database";
import { getRedisConnection } from "@docbook/queue";
import { getCityHub } from "./directory";
import { testGuideExists } from "../test-guide/slugs";

/**
 * Light existence checks for slug-based public pages, used by the request
 * proxy before a page renders. With cacheComponents the page shell streams
 * with HTTP 200 before the page can call notFound(), so an unknown slug must
 * be caught here to answer with a real 404 (audit M2).
 *
 * Each check mirrors the rule its page uses to decide notFound(). Keep this
 * file free of heavy imports: it is loaded by the proxy on every request.
 */

export type PublicRoute =
  | { kind: "doctor"; slug: string }
  | { kind: "clinic"; slug: string }
  | { kind: "book"; slug: string }
  | { kind: "page"; slug: string }
  | { kind: "question"; slug: string }
  | { kind: "article"; slug: string }
  | { kind: "labTest"; slug: string }
  | { kind: "labsIndex" }
  | { kind: "testGuide"; slug: string }
  | { kind: "tourism" }
  | { kind: "speciality"; slug: string }
  | { kind: "embedDoctor"; slug: string }
  | { kind: "embedClinic"; slug: string }
  | { kind: "cityHub"; state: string; city: string }
  | { kind: "citySpeciality"; city: string; speciality: string }
  | { kind: "lobby"; clinic: string; branch: string }
  | { kind: "event"; slug: string }
  | { kind: "eventCity"; city: string };

/**
 * Static routes that sit next to a dynamic segment (Next picks them first).
 * They must never be checked as slugs. A unit test keeps this list in step
 * with the app directory.
 */
export const STATIC_SIBLINGS: Record<string, readonly string[]> = {
  doctor: [
    "account", "analytics", "announcements", "api-keys", "appointments", "assistants", "articles", "associations", "booking-widget",
    "consult", "earnings", "feedback", "handouts", "insights", "instant", "messages", "oauth-clients", "older-patients", "opinions", "quit-support", "breathing", "mood-sleep", "sugar-care", "joint-care", "outcomes", "patients",
    "diet", "events", "exercises", "prep", "prescriptions", "procedures", "programs", "questions", "queue", "quick-replies", "reach", "recall", "referrals", "refills", "report-reviews", "reviews", "schedule-exceptions", "settings", "share", "shared-records", "slots",
    "subscription", "telemedicine", "thank-you-notes", "travel-requests", "tips", "challenges", "webhooks", "week", "year",
  ],
  clinic: [
    "account", "analytics", "announcements", "api-keys", "appointments", "associations", "booking-widget", "feedback",
    "attendance", "day-close", "events", "front-desk", "home-plans", "insights", "inventory", "lab-orders", "lab-tests", "oauth-clients", "older-patients", "opd-counters", "quit-support", "breathing", "mood-sleep", "sugar-care", "joint-care",
    "patients", "payouts", "prescriptions", "procedures", "recall", "reviews", "roster", "settings", "share", "slots", "staff", "subscription", "telemedicine", "travel-requests",
    "tips", "challenges", "webhooks", "year",
  ],
  book: ["confirmed"],
  pages: [],
  questions: ["ask"],
  health: ["write-for-us"],
  "lab-tests": ["cart"],
  events: ["in"],
};

function decode(part: string): string | null {
  try {
    const v = decodeURIComponent(part);
    return v && v.length <= 200 ? v : null;
  } catch {
    return null;
  }
}

const ONE = /^\/(doctor|clinic|book|pages|questions|health|lab-tests|test-guide|specialities|events)\/([^/]+)\/?$/;
const EVENT_CITY = /^\/events\/in\/([^/]+)\/?$/;
const TWO = /^\/(doctors|india|lobby)\/([^/]+)\/([^/]+)\/?$/;
const EMBED = /^\/embed\/book\/([^/]+)\/?$/;

const ONE_KIND = {
  doctor: "doctor",
  clinic: "clinic",
  book: "book",
  pages: "page",
  questions: "question",
  health: "article",
  "lab-tests": "labTest",
  "test-guide": "testGuide",
  specialities: "speciality",
  events: "event",
} as const;

/** The existence check a public path needs, or null when none applies. */
export function publicRouteFor(pathname: string, search?: URLSearchParams | null): PublicRoute | null {
  if (pathname === "/lab-tests" || pathname === "/lab-tests/") return { kind: "labsIndex" };
  // Health checkups are lab packages: the page exists only while labs are on.
  if (pathname === "/health-checkups" || pathname === "/health-checkups/") return { kind: "labsIndex" };
  // Medical tourism: pages that exist only while it is switched on.
  if (/^\/(for-travel-partners|patient\/medical-tourism|coordinator\/tourism|partner\/tourism|admin\/travel-partners|doctor\/shared-records|(doctor|clinic)\/travel-requests)(\/|$)/.test(pathname)) return { kind: "tourism" };
  let m = ONE.exec(pathname);
  if (m) {
    const section = m[1] as keyof typeof ONE_KIND;
    if (STATIC_SIBLINGS[section]?.includes(m[2]!)) return null;
    const slug = decode(m[2]!);
    return slug ? { kind: ONE_KIND[section], slug } : null;
  }
  m = EVENT_CITY.exec(pathname);
  if (m) {
    const city = decode(m[1]!);
    return city ? { kind: "eventCity", city } : null;
  }
  m = TWO.exec(pathname);
  if (m) {
    const a = decode(m[2]!);
    const b = decode(m[3]!);
    if (!a || !b) return null;
    if (m[1] === "doctors") return { kind: "citySpeciality", city: a, speciality: b };
    if (m[1] === "india") return { kind: "cityHub", state: a, city: b };
    return { kind: "lobby", clinic: a, branch: b };
  }
  m = EMBED.exec(pathname);
  if (m) {
    const slug = decode(m[1]!);
    if (!slug) return null;
    return search?.get("kind") === "clinic" ? { kind: "embedClinic", slug } : { kind: "embedDoctor", slug };
  }
  return null;
}

/** "new-delhi" → "New Delhi" (the city/speciality page matches on this). */
function titleCase(slug: string) {
  return slug
    .split("-")
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

const found = (row: unknown) => row != null;

/**
 * The labs.enabled switch (default on), read straight from the table so the
 * proxy stays light. Uncached, so switching labs off shows at once.
 */
async function labsOn(db: PrismaClient): Promise<boolean> {
  const row = await db.systemSetting.findUnique({ where: { key: "labs.enabled" }, select: { value: true } });
  const raw = row?.value?.trim();
  return raw ? raw === "true" : true;
}

/** The tourism.enabled switch (default off). Uncached, as above. */
async function tourismOn(db: PrismaClient): Promise<boolean> {
  const row = await db.systemSetting.findUnique({ where: { key: "tourism.enabled" }, select: { value: true } });
  return row?.value?.trim() === "true";
}

/** Uncached lookup. Throws on database errors. */
export async function publicRouteExists(db: PrismaClient, route: PublicRoute, now = new Date()): Promise<boolean> {
  switch (route.kind) {
    case "doctor":
    case "embedDoctor":
      return found(
        await db.doctorProfile.findFirst({ where: { slug: route.slug, verificationStatus: "APPROVED" }, select: { id: true } }),
      );
    case "clinic":
      return found(
        await db.clinic.findFirst({ where: { slug: route.slug, verificationStatus: "APPROVED" }, select: { id: true } }),
      );
    case "embedClinic":
      return found(
        await db.clinic.findFirst({
          where: { slug: route.slug, verificationStatus: "APPROVED", isSandbox: false },
          select: { id: true },
        }),
      );
    case "book":
      // Bookable: approved, with a practice location or an active clinic association.
      return found(
        await db.doctorProfile.findFirst({
          where: {
            slug: route.slug,
            verificationStatus: "APPROVED",
            OR: [
              { locations: { some: {} } },
              { associations: { some: { status: "ACTIVE", permissions: { canReceiveBookings: true } } } },
            ],
          },
          select: { id: true },
        }),
      );
    case "page":
      // Published, or a scheduled version that is already due (the page publishes it on read).
      return found(
        await db.cmsPage.findFirst({
          where: {
            slug: route.slug,
            NOT: { category: { in: ["home", "template"] } },
            OR: [
              { publishedData: { not: Prisma.AnyNull } },
              { scheduledAt: { lte: now }, scheduledData: { not: Prisma.AnyNull } },
            ],
          },
          select: { id: true },
        }),
      );
    case "question":
      return found(
        await db.healthQuestion.findFirst({
          where: { slug: route.slug, status: "ANSWERED", answers: { some: { status: "PUBLISHED" } } },
          select: { id: true },
        }),
      );
    case "speciality":
      return found(await db.speciality.findFirst({ where: { slug: route.slug, isActive: true }, select: { id: true } }));
    case "article":
      return found(
        await db.healthArticle.findFirst({ where: { slug: route.slug, status: "PUBLISHED" }, select: { id: true } }),
      );
    case "tourism":
      return tourismOn(db);
    case "labsIndex":
      return labsOn(db);
    case "testGuide":
      return testGuideExists(db, route.slug);
    case "labTest":
      if (!(await labsOn(db))) return false;
      return found(
        await db.labTest.findFirst({
          where: { slug: route.slug, isActive: true, clinic: { isLab: true, isSandbox: false, isDemo: false } },
          select: { id: true },
        }),
      );
    case "lobby":
      return found(
        await db.clinic.findFirst({
          where: {
            slug: route.clinic,
            verificationStatus: "APPROVED",
            branches: { some: { slug: route.branch, isActive: true } },
          },
          select: { id: true },
        }),
      );
    case "event":
      return found(
        await db.healthEvent.findFirst({
          where: { slug: route.slug, status: { in: ["published", "cancelled"] }, publishedAt: { not: null } },
          select: { id: true },
        }),
      );
    case "eventCity":
      return found(
        await db.healthEvent.findFirst({
          where: { citySlug: route.city.toLowerCase(), status: "published", startsAt: { gt: new Date() } },
          select: { id: true },
        }),
      );
    case "cityHub":
      return found(await getCityHub(db, route.state.toLowerCase(), route.city.toLowerCase()));
    case "citySpeciality": {
      const catalogue = await db.speciality.findUnique({ where: { slug: route.speciality }, select: { id: true } });
      const speciality = catalogue ? route.speciality : titleCase(route.speciality);
      return found(
        await db.doctorProfile.findFirst({
          where: {
            verificationStatus: "APPROVED",
            isDemo: false,
            specialities: {
              some: {
                speciality: { OR: [{ slug: speciality }, { name: { equals: speciality, mode: "insensitive" } }] },
              },
            },
            locations: { some: { city: { equals: titleCase(route.city), mode: "insensitive" } } },
          },
          select: { id: true },
        }),
      );
    }
  }
}

export function publicRouteCacheKey(route: PublicRoute): string {
  const parts = Object.entries(route)
    .filter(([k]) => k !== "kind")
    .map(([, v]) => encodeURIComponent(String(v)));
  return `rx:${route.kind}:${parts.join("/")}`;
}

export const ROUTE_EXISTS_TTL_MS = 60_000;
export const ROUTE_MISSING_TTL_MS = 10_000;
const MEMORY_MAX = 5_000;
const REDIS_TIMEOUT_MS = 150;
const REDIS_BACKOFF_MS = 10_000;

const memory = new Map<string, { exists: boolean; until: number }>();
let redisDownUntil = 0;

function remember(key: string, exists: boolean, now: number) {
  if (memory.size >= MEMORY_MAX) {
    // Drop the oldest entries (Map keeps insertion order).
    const drop = Math.ceil(MEMORY_MAX / 10);
    for (const k of memory.keys()) {
      memory.delete(k);
      if (memory.size <= MEMORY_MAX - drop) break;
    }
  }
  memory.set(key, { exists, until: now + (exists ? ROUTE_EXISTS_TTL_MS : ROUTE_MISSING_TTL_MS) });
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("route-exists: redis timeout")), ms);
    promise.then(
      (v) => {
        clearTimeout(timer);
        resolve(v);
      },
      (e) => {
        clearTimeout(timer);
        reject(e);
      },
    );
  });
}

type RedisLike = {
  status?: string;
  get(key: string): Promise<string | null>;
  set(key: string, value: string, mode: "PX", ms: number): Promise<unknown>;
};

function redisClient(): RedisLike | null {
  if (Date.now() < redisDownUntil) return null;
  const redis = getRedisConnection() as unknown as RedisLike | null;
  if (!redis || redis.status === "end") return null;
  return redis;
}

/**
 * Cached existence: Redis when REDIS_URL is set (shared by every process),
 * else in-process. Positives live 60 s, misses 10 s. Returns null when the
 * lookup fails, so the caller lets the page render (fail open).
 */
export async function cachedPublicRouteExists(
  db: PrismaClient,
  route: PublicRoute,
  opts: { redis?: RedisLike | null } = {},
): Promise<boolean | null> {
  if (route.kind === "tourism") {
    try {
      return await tourismOn(db);
    } catch {
      return null;
    }
  }
  if (route.kind === "labsIndex" || route.kind === "labTest") {
    // The on/off switch is checked on every request; only the test lookup is cached.
    try {
      if (!(await labsOn(db))) return false;
    } catch {
      return null;
    }
    if (route.kind === "labsIndex") return true;
  }
  const key = publicRouteCacheKey(route);
  const redis = opts.redis === undefined ? redisClient() : opts.redis;
  if (redis) {
    try {
      const hit = await withTimeout(redis.get(key), REDIS_TIMEOUT_MS);
      if (hit === "1" || hit === "0") return hit === "1";
    } catch {
      redisDownUntil = Date.now() + REDIS_BACKOFF_MS;
      return cachedInMemory(db, route, key);
    }
    let exists: boolean;
    try {
      exists = await publicRouteExists(db, route);
    } catch {
      return null;
    }
    void redis
      .set(key, exists ? "1" : "0", "PX", exists ? ROUTE_EXISTS_TTL_MS : ROUTE_MISSING_TTL_MS)
      .catch(() => {});
    return exists;
  }
  return cachedInMemory(db, route, key);
}

async function cachedInMemory(db: PrismaClient, route: PublicRoute, key: string): Promise<boolean | null> {
  const now = Date.now();
  const hit = memory.get(key);
  if (hit && hit.until > now) return hit.exists;
  try {
    const exists = await publicRouteExists(db, route);
    remember(key, exists, now);
    return exists;
  } catch {
    return null;
  }
}

/** Test helper. */
export function resetRouteExistsCache() {
  memory.clear();
  redisDownUntil = 0;
}
